alter table public.basket_items
  add column if not exists selected_option_ids uuid[] not null default '{}'::uuid[];

alter table public.merchant_order_items
  add column if not exists selected_options_snapshot jsonb not null default '[]'::jsonb,
  add column if not exists option_price_delta numeric(14,2) not null default 0;

create or replace function public.sync_basket_items(p_basket_id uuid, p_items jsonb)
returns void
language plpgsql
set search_path = ''
as $function$
declare
  v_item record;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Basket items must be a JSON array' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(
      client_product_key text,
      product_id uuid,
      retailer_product_id uuid,
      product_name_snapshot text,
      quantity integer,
      unit text,
      unit_price_snapshot numeric,
      selected_option_ids uuid[]
    )
    where coalesce(trim(x.client_product_key), '') = ''
       or coalesce(trim(x.product_name_snapshot), '') = ''
       or x.quantity is null or x.quantity < 1
       or x.unit_price_snapshot is null or x.unit_price_snapshot < 0
       or (x.retailer_product_id is not null and x.product_id is null)
       or cardinality(coalesce(x.selected_option_ids, '{}'::uuid[])) > 30
       or cardinality(coalesce(x.selected_option_ids, '{}'::uuid[])) <>
          (select count(distinct chosen.option_id)
           from unnest(coalesce(x.selected_option_ids, '{}'::uuid[])) as chosen(option_id))
       or (x.retailer_product_id is null and cardinality(coalesce(x.selected_option_ids, '{}'::uuid[])) > 0)
  ) then
    raise exception 'Basket item data or selected options are invalid' using errcode = '22023';
  end if;

  if (
    select count(*) <> count(distinct x.client_product_key)
    from jsonb_to_recordset(p_items) as x(
      client_product_key text,
      product_id uuid,
      retailer_product_id uuid,
      product_name_snapshot text,
      quantity integer,
      unit text,
      unit_price_snapshot numeric,
      selected_option_ids uuid[]
    )
  ) then
    raise exception 'Basket contains duplicate product keys' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.baskets b
    join public.households h on h.id = b.household_id
    where b.id = p_basket_id and h.user_id = auth.uid()
  ) then
    raise exception 'Basket not found or access denied' using errcode = '42501';
  end if;

  -- A merchant line must still match the active price for this exact store.
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(
      client_product_key text,
      product_id uuid,
      retailer_product_id uuid,
      product_name_snapshot text,
      quantity integer,
      unit text,
      unit_price_snapshot numeric,
      selected_option_ids uuid[]
    )
    join public.baskets b on b.id = p_basket_id
    where x.retailer_product_id is not null
      and not exists (
        select 1
        from public.retailer_products rp
        join public.retailers r on r.id = rp.retailer_id
        join public.store_prices sp on sp.retailer_product_id = rp.id and sp.retailer_id = rp.retailer_id
        join public.stores s on s.id = sp.store_id and s.retailer_id = sp.retailer_id
        where rp.id = x.retailer_product_id
          and rp.product_id = x.product_id
          and rp.is_active = true
          and rp.is_published = true
          and r.status = 'active'
          and s.status = 'active'
          and s.id = b.store_id
          and sp.currency_code = b.currency_code
          and sp.unit_price = x.unit_price_snapshot
          and sp.valid_from <= now()
          and (sp.valid_until is null or sp.valid_until > now())
      )
  ) then
    raise exception 'A retailer item price is no longer valid for this store. Refresh the catalogue.' using errcode = '22023';
  end if;

  -- Every selected option must be available and belong to this exact listing.
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(
      client_product_key text,
      product_id uuid,
      retailer_product_id uuid,
      product_name_snapshot text,
      quantity integer,
      unit text,
      unit_price_snapshot numeric,
      selected_option_ids uuid[]
    )
    cross join lateral unnest(coalesce(x.selected_option_ids, '{}'::uuid[])) as chosen(option_id)
    left join public.retailer_products rp on rp.id = x.retailer_product_id
    where not exists (
      select 1
      from public.retailer_product_option_groups g
      join public.retailer_product_options o
        on o.option_group_id = g.id and o.retailer_id = g.retailer_id
      where o.id = chosen.option_id
        and o.is_available = true
        and g.retailer_product_id = rp.id
        and g.retailer_id = rp.retailer_id
    )
  ) then
    raise exception 'One or more selected options are no longer available for this item.' using errcode = '22023';
  end if;

  -- Enforce each merchant-defined group's minimum and maximum selection counts.
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(
      client_product_key text,
      product_id uuid,
      retailer_product_id uuid,
      product_name_snapshot text,
      quantity integer,
      unit text,
      unit_price_snapshot numeric,
      selected_option_ids uuid[]
    )
    join public.retailer_products rp on rp.id = x.retailer_product_id
    join public.retailer_product_option_groups g
      on g.retailer_product_id = rp.id and g.retailer_id = rp.retailer_id
    where (
      select count(*)
      from public.retailer_product_options o
      where o.option_group_id = g.id
        and o.retailer_id = g.retailer_id
        and o.is_available = true
        and o.id = any(coalesce(x.selected_option_ids, '{}'::uuid[]))
    ) < g.minimum_selected
    or (
      select count(*)
      from public.retailer_product_options o
      where o.option_group_id = g.id
        and o.retailer_id = g.retailer_id
        and o.is_available = true
        and o.id = any(coalesce(x.selected_option_ids, '{}'::uuid[]))
    ) > g.maximum_selected
  ) then
    raise exception 'Selected options do not meet the merchant selection rules.' using errcode = '22023';
  end if;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x(
      client_product_key text,
      product_id uuid,
      retailer_product_id uuid,
      product_name_snapshot text,
      quantity integer,
      unit text,
      unit_price_snapshot numeric,
      selected_option_ids uuid[]
    )
  loop
    update public.basket_items
    set client_product_key = v_item.client_product_key
    where id = (
      select bi.id
      from public.basket_items bi
      where bi.basket_id = p_basket_id
        and bi.client_product_key is null
        and bi.product_name_snapshot = v_item.product_name_snapshot
      order by bi.created_at
      limit 1
    );

    insert into public.basket_items (
      basket_id,
      client_product_key,
      product_id,
      retailer_product_id,
      product_name_snapshot,
      quantity,
      unit,
      unit_price_snapshot,
      selected_option_ids,
      updated_at
    ) values (
      p_basket_id,
      v_item.client_product_key,
      v_item.product_id,
      v_item.retailer_product_id,
      v_item.product_name_snapshot,
      v_item.quantity,
      coalesce(nullif(v_item.unit, ''), 'each'),
      v_item.unit_price_snapshot,
      coalesce(v_item.selected_option_ids, '{}'::uuid[]),
      now()
    )
    on conflict (basket_id, client_product_key)
    do update set
      product_id = excluded.product_id,
      retailer_product_id = excluded.retailer_product_id,
      product_name_snapshot = excluded.product_name_snapshot,
      quantity = excluded.quantity,
      unit = excluded.unit,
      unit_price_snapshot = excluded.unit_price_snapshot,
      selected_option_ids = excluded.selected_option_ids,
      updated_at = now();
  end loop;

  delete from public.basket_items bi
  where bi.basket_id = p_basket_id
    and bi.client_product_key is not null
    and not exists (
      select 1
      from jsonb_to_recordset(p_items) as x(
        client_product_key text,
        product_id uuid,
        retailer_product_id uuid,
        product_name_snapshot text,
        quantity integer,
        unit text,
        unit_price_snapshot numeric,
        selected_option_ids uuid[]
      )
      where x.client_product_key = bi.client_product_key
    );
end;
$function$;

create or replace function private.place_merchant_order(
  p_basket_id uuid,
  p_fulfillment_type text,
  p_delivery_address jsonb default '{}'::jsonb,
  p_customer_note text default null
)
returns table (
  order_id uuid,
  order_code text,
  order_status text,
  payment_status text,
  subtotal numeric,
  delivery_fee numeric,
  total_amount numeric
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_store_id uuid;
  v_retailer_id uuid;
  v_currency_code char(3);
  v_delivery_enabled boolean;
  v_pickup_enabled boolean;
  v_default_delivery_fee numeric(14,2);
  v_minimum_order_amount numeric(14,2);
  v_item_count integer;
  v_valid_count integer;
  v_subtotal numeric(14,2) := 0;
  v_delivery_fee numeric(14,2);
  v_total_amount numeric(14,2);
  v_order_id uuid;
  v_order_code text;
  v_item record;
begin
  if v_user_id is null then
    raise exception 'Sign in before placing an order.' using errcode = '28000';
  end if;
  if p_fulfillment_type not in ('delivery','pickup') then
    raise exception 'Choose delivery or pickup.' using errcode = '22023';
  end if;
  if p_fulfillment_type = 'delivery' and (
    p_delivery_address is null or jsonb_typeof(p_delivery_address) <> 'object'
    or length(trim(coalesce(p_delivery_address->>'address_line',''))) < 5
  ) then
    raise exception 'A complete delivery address is required.' using errcode = '22023';
  end if;

  select b.household_id,b.store_id,s.retailer_id,s.currency_code,
    s.delivery_enabled,s.pickup_enabled,s.default_delivery_fee,s.minimum_order_amount
  into v_household_id,v_store_id,v_retailer_id,v_currency_code,
    v_delivery_enabled,v_pickup_enabled,v_default_delivery_fee,v_minimum_order_amount
  from public.baskets b
  join public.households h on h.id=b.household_id
  join public.stores s on s.id=b.store_id
  join public.retailers r on r.id=s.retailer_id
  where b.id=p_basket_id
    and h.user_id=v_user_id
    and s.status='active'
    and r.status='active'
  for update of b;

  if v_household_id is null or v_store_id is null or v_retailer_id is null then
    raise exception 'This basket is not linked to an active retailer and store.' using errcode = '22023';
  end if;
  if p_fulfillment_type='delivery' and not v_delivery_enabled then
    raise exception 'This store has not enabled delivery.' using errcode = '22023';
  end if;
  if p_fulfillment_type='pickup' and not v_pickup_enabled then
    raise exception 'This store has not enabled collection.' using errcode = '22023';
  end if;
  if p_fulfillment_type='delivery' and v_default_delivery_fee is null then
    raise exception 'This store has not configured a delivery fee yet.' using errcode = '22023';
  end if;

  perform 1 from public.basket_items bi where bi.basket_id=p_basket_id for update;
  select count(*) into v_item_count from public.basket_items bi where bi.basket_id=p_basket_id;
  if v_item_count=0 then
    raise exception 'Your basket is empty.' using errcode = '22023';
  end if;

  select count(*) into v_valid_count
  from public.basket_items bi
  join public.retailer_products rp
    on rp.id=bi.retailer_product_id and rp.retailer_id=v_retailer_id
    and rp.is_active=true and rp.is_published=true
  join public.product_catalog pc on pc.id=rp.product_id and pc.is_active=true
  join lateral (
    select sp.unit_price
    from public.store_prices sp
    where sp.store_id=v_store_id and sp.retailer_id=v_retailer_id
      and sp.retailer_product_id=rp.id
      and sp.valid_from<=now()
      and (sp.valid_until is null or sp.valid_until>now())
    order by sp.valid_from desc
    limit 1
  ) price on true
  left join lateral (
    select coalesce(sum(o.price_delta),0)::numeric(14,2) as price_delta
    from public.retailer_product_option_groups g
    join public.retailer_product_options o
      on o.option_group_id=g.id and o.retailer_id=g.retailer_id
    where g.retailer_product_id=rp.id
      and g.retailer_id=rp.retailer_id
      and o.is_available=true
      and o.id=any(coalesce(bi.selected_option_ids,'{}'::uuid[]))
  ) extras on true
  where bi.basket_id=p_basket_id
    and bi.quantity>0
    and price.unit_price + coalesce(extras.price_delta,0) >= 0
    and not exists (
      select 1
      from unnest(coalesce(bi.selected_option_ids,'{}'::uuid[])) as chosen(option_id)
      where not exists (
        select 1
        from public.retailer_product_option_groups g
        join public.retailer_product_options o
          on o.option_group_id=g.id and o.retailer_id=g.retailer_id
        where o.id=chosen.option_id
          and o.is_available=true
          and g.retailer_product_id=rp.id
          and g.retailer_id=rp.retailer_id
      )
    )
    and not exists (
      select 1
      from public.retailer_product_option_groups g
      where g.retailer_product_id=rp.id
        and g.retailer_id=rp.retailer_id
        and (
          (select count(*)
           from public.retailer_product_options o
           where o.option_group_id=g.id
             and o.retailer_id=g.retailer_id
             and o.is_available=true
             and o.id=any(coalesce(bi.selected_option_ids,'{}'::uuid[]))
          ) < g.minimum_selected
          or
          (select count(*)
           from public.retailer_product_options o
           where o.option_group_id=g.id
             and o.retailer_id=g.retailer_id
             and o.is_available=true
             and o.id=any(coalesce(bi.selected_option_ids,'{}'::uuid[]))
          ) > g.maximum_selected
        )
    );

  if v_valid_count<>v_item_count then
    raise exception 'One or more products, prices or selected options are no longer valid. Refresh your basket before checkout.' using errcode = '22023';
  end if;

  select coalesce(sum(bi.quantity*(price.unit_price+coalesce(extras.price_delta,0))),0)::numeric(14,2)
  into v_subtotal
  from public.basket_items bi
  join public.retailer_products rp
    on rp.id=bi.retailer_product_id and rp.retailer_id=v_retailer_id
    and rp.is_active=true and rp.is_published=true
  join public.product_catalog pc on pc.id=rp.product_id and pc.is_active=true
  join lateral (
    select sp.unit_price
    from public.store_prices sp
    where sp.store_id=v_store_id and sp.retailer_id=v_retailer_id
      and sp.retailer_product_id=rp.id
      and sp.valid_from<=now()
      and (sp.valid_until is null or sp.valid_until>now())
    order by sp.valid_from desc
    limit 1
  ) price on true
  left join lateral (
    select coalesce(sum(o.price_delta),0)::numeric(14,2) as price_delta
    from public.retailer_product_option_groups g
    join public.retailer_product_options o
      on o.option_group_id=g.id and o.retailer_id=g.retailer_id
    where g.retailer_product_id=rp.id
      and g.retailer_id=rp.retailer_id
      and o.is_available=true
      and o.id=any(coalesce(bi.selected_option_ids,'{}'::uuid[]))
  ) extras on true
  where bi.basket_id=p_basket_id;

  if v_minimum_order_amount is not null and v_subtotal<v_minimum_order_amount then
    raise exception 'This store requires a minimum order of %.',v_minimum_order_amount using errcode = '22023';
  end if;

  v_delivery_fee:=case when p_fulfillment_type='pickup' then 0 else v_default_delivery_fee end;
  v_total_amount:=v_subtotal+v_delivery_fee;
  v_order_code:='SB-'||to_char(now() at time zone 'UTC','YYMMDD')||'-'||
    upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));

  insert into public.merchant_orders (
    order_code,household_id,retailer_id,store_id,basket_id,
    fulfillment_type,status,payment_status,currency_code,
    subtotal,delivery_fee,total_amount,delivery_address,customer_note
  )
  values (
    v_order_code,v_household_id,v_retailer_id,v_store_id,p_basket_id,
    p_fulfillment_type,'awaiting_payment','awaiting_payment',v_currency_code,
    v_subtotal,v_delivery_fee,v_total_amount,
    case when p_fulfillment_type='delivery' then p_delivery_address else '{}'::jsonb end,
    nullif(trim(coalesce(p_customer_note,'')),'')
  )
  returning id into v_order_id;

  for v_item in
    select
      bi.quantity,
      bi.unit,
      coalesce(nullif(rp.display_name,''),pc.name) as product_name,
      rp.product_id,
      rp.id as retailer_product_id,
      rp.retailer_sku,
      price.unit_price,
      coalesce(extras.price_delta,0)::numeric(14,2) as option_price_delta,
      coalesce(extras.selected_options_snapshot,'[]'::jsonb) as selected_options_snapshot
    from public.basket_items bi
    join public.retailer_products rp
      on rp.id=bi.retailer_product_id and rp.retailer_id=v_retailer_id
      and rp.is_active=true and rp.is_published=true
    join public.product_catalog pc on pc.id=rp.product_id and pc.is_active=true
    join lateral (
      select sp.unit_price
      from public.store_prices sp
      where sp.store_id=v_store_id and sp.retailer_id=v_retailer_id
        and sp.retailer_product_id=rp.id
        and sp.valid_from<=now()
        and (sp.valid_until is null or sp.valid_until>now())
      order by sp.valid_from desc
      limit 1
    ) price on true
    left join lateral (
      select
        coalesce(sum(o.price_delta),0)::numeric(14,2) as price_delta,
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'group_id',g.id,
              'group_name',g.name,
              'option_id',o.id,
              'name',o.name,
              'price_delta',o.price_delta
            ) order by g.sort_order,o.sort_order
          ),
          '[]'::jsonb
        ) as selected_options_snapshot
      from public.retailer_product_option_groups g
      join public.retailer_product_options o
        on o.option_group_id=g.id and o.retailer_id=g.retailer_id
      where g.retailer_product_id=rp.id
        and g.retailer_id=rp.retailer_id
        and o.is_available=true
        and o.id=any(coalesce(bi.selected_option_ids,'{}'::uuid[]))
    ) extras on true
    where bi.basket_id=p_basket_id
  loop
    insert into public.merchant_order_items (
      order_id,
      product_id,
      retailer_product_id,
      product_name_snapshot,
      retailer_sku_snapshot,
      quantity,
      unit,
      unit_price,
      line_total,
      option_price_delta,
      selected_options_snapshot
    )
    values (
      v_order_id,
      v_item.product_id,
      v_item.retailer_product_id,
      v_item.product_name,
      v_item.retailer_sku,
      v_item.quantity,
      v_item.unit,
      v_item.unit_price,
      round(v_item.quantity*(v_item.unit_price+v_item.option_price_delta),2),
      v_item.option_price_delta,
      v_item.selected_options_snapshot
    );
  end loop;

  if p_fulfillment_type='delivery' then
    insert into public.delivery_jobs(order_id,retailer_id,status)
    values(v_order_id,v_retailer_id,'pending_assignment');
  end if;

  insert into public.merchant_order_status_events(order_id,from_status,to_status,actor_user_id,actor_type,note)
  values(v_order_id,null,'awaiting_payment',v_user_id,'shopper','Order created; awaiting payment confirmation.');

  return query select v_order_id,v_order_code,'awaiting_payment'::text,
    'awaiting_payment'::text,v_subtotal,v_delivery_fee,v_total_amount;
end;
$function$;

revoke all on function public.sync_basket_items(uuid,jsonb) from public,anon;
grant execute on function public.sync_basket_items(uuid,jsonb) to authenticated;
revoke all on function private.place_merchant_order(uuid,text,jsonb,text) from public,anon;
grant execute on function private.place_merchant_order(uuid,text,jsonb,text) to authenticated;
