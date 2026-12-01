-- Enforce configured fulfilment and create one atomic checkout across multiple merchants.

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
as 'declare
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
    raise exception ''Sign in before placing an order.'' using errcode = ''28000'';
  end if;
  if p_fulfillment_type not in (''delivery'',''pickup'') then
    raise exception ''Choose delivery or pickup.'' using errcode = ''22023'';
  end if;
  if p_fulfillment_type = ''delivery'' and (
    p_delivery_address is null or jsonb_typeof(p_delivery_address) <> ''object''
    or length(trim(coalesce(p_delivery_address->>''address_line'',''''))) < 5
  ) then
    raise exception ''A complete delivery address is required.'' using errcode = ''22023'';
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
    and s.status=''active''
    and r.status=''active''
  for update of b;

  if v_household_id is null or v_store_id is null or v_retailer_id is null then
    raise exception ''This basket is not linked to an active retailer and store.'' using errcode = ''22023'';
  end if;
  if p_fulfillment_type=''delivery'' and not v_delivery_enabled then
    raise exception ''This store has not enabled delivery.'' using errcode = ''22023'';
  end if;
  if p_fulfillment_type=''pickup'' and not v_pickup_enabled then
    raise exception ''This store has not enabled collection.'' using errcode = ''22023'';
  end if;
  if p_fulfillment_type=''delivery'' and v_default_delivery_fee is null then
    raise exception ''This store has not configured a delivery fee yet.'' using errcode = ''22023'';
  end if;

  perform 1 from public.basket_items bi where bi.basket_id=p_basket_id for update;
  select count(*) into v_item_count from public.basket_items bi where bi.basket_id=p_basket_id;
  if v_item_count=0 then
    raise exception ''Your basket is empty.'' using errcode = ''22023'';
  end if;

  select count(*) into v_valid_count
  from public.basket_items bi
  join public.retailer_products rp
    on rp.id=bi.retailer_product_id and rp.retailer_id=v_retailer_id
    and rp.is_active=true and rp.is_published=true
  join public.product_catalog pc on pc.id=rp.product_id and pc.is_active=true
  join lateral (
    select sp.unit_price from public.store_prices sp
    where sp.store_id=v_store_id and sp.retailer_id=v_retailer_id
      and sp.retailer_product_id=rp.id
      and sp.valid_from<=now() and (sp.valid_until is null or sp.valid_until>now())
    order by sp.valid_from desc limit 1
  ) price on true
  where bi.basket_id=p_basket_id and bi.quantity>0;

  if v_valid_count<>v_item_count then
    raise exception ''One or more basket items are not currently published with a valid store price. Refresh your basket before checkout.'' using errcode = ''22023'';
  end if;

  select coalesce(sum(bi.quantity*price.unit_price),0)::numeric(14,2)
  into v_subtotal
  from public.basket_items bi
  join public.retailer_products rp
    on rp.id=bi.retailer_product_id and rp.retailer_id=v_retailer_id
    and rp.is_active=true and rp.is_published=true
  join public.product_catalog pc on pc.id=rp.product_id and pc.is_active=true
  join lateral (
    select sp.unit_price from public.store_prices sp
    where sp.store_id=v_store_id and sp.retailer_id=v_retailer_id
      and sp.retailer_product_id=rp.id
      and sp.valid_from<=now() and (sp.valid_until is null or sp.valid_until>now())
    order by sp.valid_from desc limit 1
  ) price on true
  where bi.basket_id=p_basket_id;

  if v_minimum_order_amount is not null and v_subtotal<v_minimum_order_amount then
    raise exception ''This store requires a minimum order of %.'',v_minimum_order_amount using errcode = ''22023'';
  end if;

  v_delivery_fee:=case when p_fulfillment_type=''pickup'' then 0 else v_default_delivery_fee end;
  v_total_amount:=v_subtotal+v_delivery_fee;
  v_order_code:=''SB-''||to_char(now() at time zone ''UTC'',''YYMMDD'')||''-''||
    upper(substr(replace(gen_random_uuid()::text,''-'',''''),1,6));

  insert into public.merchant_orders (
    order_code,household_id,retailer_id,store_id,basket_id,
    fulfillment_type,status,payment_status,currency_code,
    subtotal,delivery_fee,total_amount,delivery_address,customer_note
  )
  values (
    v_order_code,v_household_id,v_retailer_id,v_store_id,p_basket_id,
    p_fulfillment_type,''awaiting_payment'',''awaiting_payment'',v_currency_code,
    v_subtotal,v_delivery_fee,v_total_amount,
    case when p_fulfillment_type=''delivery'' then p_delivery_address else ''{}''::jsonb end,
    nullif(trim(coalesce(p_customer_note,'''')),'''')
  )
  returning id into v_order_id;

  for v_item in
    select bi.quantity,bi.unit,
      coalesce(nullif(rp.display_name,''''),pc.name) as product_name,
      rp.product_id,rp.id as retailer_product_id,rp.retailer_sku,price.unit_price
    from public.basket_items bi
    join public.retailer_products rp
      on rp.id=bi.retailer_product_id and rp.retailer_id=v_retailer_id
      and rp.is_active=true and rp.is_published=true
    join public.product_catalog pc on pc.id=rp.product_id and pc.is_active=true
    join lateral (
      select sp.unit_price from public.store_prices sp
      where sp.store_id=v_store_id and sp.retailer_id=v_retailer_id
        and sp.retailer_product_id=rp.id
        and sp.valid_from<=now() and (sp.valid_until is null or sp.valid_until>now())
      order by sp.valid_from desc limit 1
    ) price on true
    where bi.basket_id=p_basket_id
  loop
    insert into public.merchant_order_items (
      order_id,product_id,retailer_product_id,product_name_snapshot,
      retailer_sku_snapshot,quantity,unit,unit_price,line_total
    )
    values (
      v_order_id,v_item.product_id,v_item.retailer_product_id,v_item.product_name,
      v_item.retailer_sku,v_item.quantity,v_item.unit,v_item.unit_price,
      round(v_item.quantity*v_item.unit_price,2)
    );
  end loop;

  if p_fulfillment_type=''delivery'' then
    insert into public.delivery_jobs(order_id,retailer_id,status)
    values(v_order_id,v_retailer_id,''pending_assignment'');
  end if;

  insert into public.merchant_order_status_events(order_id,from_status,to_status,actor_user_id,actor_type,note)
  values(v_order_id,null,''awaiting_payment'',v_user_id,''shopper'',''Order created; awaiting payment confirmation.'');

  return query select v_order_id,v_order_code,''awaiting_payment''::text,
    ''awaiting_payment''::text,v_subtotal,v_delivery_fee,v_total_amount;
end;';

create or replace function private.place_merchant_checkout(p_baskets jsonb)
returns table (
  checkout_session_id uuid,
  checkout_code text,
  merchant_order_count integer,
  subtotal numeric,
  delivery_total numeric,
  total_amount numeric
)
language plpgsql
security definer
set search_path = ''
as 'declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_currency_code char(3);
  v_checkout_id uuid;
  v_checkout_code text;
  v_order record;
  v_input record;
  v_order_ids uuid[] := array[]::uuid[];
  v_subtotal numeric(14,2) := 0;
  v_delivery_total numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_count integer := 0;
  v_basket_id uuid;
  v_fulfillment text;
  v_address jsonb;
begin
  if v_user_id is null then
    raise exception ''Sign in before checkout.'' using errcode = ''28000'';
  end if;
  if p_baskets is null or jsonb_typeof(p_baskets)<>''array''
     or jsonb_array_length(p_baskets)<1 or jsonb_array_length(p_baskets)>10 then
    raise exception ''Choose between one and ten store baskets for checkout.'' using errcode = ''22023'';
  end if;
  if (select count(distinct value->>''basket_id'') from jsonb_array_elements(p_baskets))<>jsonb_array_length(p_baskets) then
    raise exception ''A store basket can only appear once in a checkout.'' using errcode = ''22023'';
  end if;

  for v_input in select value from jsonb_array_elements(p_baskets)
  loop
    if nullif(v_input.value->>''basket_id'','''') is null then
      raise exception ''Every merchant checkout entry must include a basket.'' using errcode = ''22023'';
    end if;
    v_basket_id:=(v_input.value->>''basket_id'')::uuid;
    v_fulfillment:=coalesce(nullif(v_input.value->>''fulfillment_type'',''''),''delivery'');
    v_address:=coalesce(v_input.value->''delivery_address'',''{}''::jsonb);
    select * into v_order
    from private.place_merchant_order(
      v_basket_id,
      v_fulfillment,
      v_address,
      v_input.value->>''customer_note''
    );
    if v_household_id is null then
      select b.household_id,b.currency_code
        into v_household_id,v_currency_code
      from public.baskets b where b.id=v_basket_id;
    else
      if not exists (
        select 1 from public.baskets b
        where b.id=v_basket_id and b.household_id=v_household_id
      ) then
        raise exception ''All store baskets in one checkout must belong to the same household.'' using errcode = ''22023'';
      end if;
    end if;
    if v_currency_code is distinct from (
      select s.currency_code from public.baskets b join public.stores s on s.id=b.store_id where b.id=v_basket_id
    ) then
      raise exception ''All merchants in one checkout must use the same currency.'' using errcode = ''22023'';
    end if;
    v_order_ids:=array_append(v_order_ids,v_order.order_id);
    v_subtotal:=v_subtotal+v_order.subtotal;
    v_delivery_total:=v_delivery_total+coalesce(v_order.delivery_fee,0);
    v_total:=v_total+v_order.total_amount;
    v_count:=v_count+1;
  end loop;

  v_checkout_code:=''SBX-''||to_char(now() at time zone ''UTC'',''YYMMDD'')||''-''||
    upper(substr(replace(gen_random_uuid()::text,''-'',''''),1,7));
  insert into public.checkout_sessions(
    checkout_code,household_id,status,currency_code,subtotal,delivery_total,total_amount
  )
  values(v_checkout_code,v_household_id,''awaiting_payment'',v_currency_code,v_subtotal,v_delivery_total,v_total)
  returning id into v_checkout_id;

  update public.merchant_orders
    set checkout_session_id=v_checkout_id,updated_at=now()
  where id=any(v_order_ids);

  return query select v_checkout_id,v_checkout_code,v_count,v_subtotal,v_delivery_total,v_total;
end;';

create or replace function public.place_merchant_checkout(p_baskets jsonb)
returns table (
  checkout_session_id uuid,
  checkout_code text,
  merchant_order_count integer,
  subtotal numeric,
  delivery_total numeric,
  total_amount numeric
)
language sql
security invoker
set search_path = ''
as 'select * from private.place_merchant_checkout(p_baskets);';

grant execute on function private.place_merchant_checkout(jsonb) to authenticated;
grant execute on function public.place_merchant_checkout(jsonb) to authenticated;
revoke all on function public.place_merchant_checkout(jsonb) from public,anon;
revoke all on function private.place_merchant_checkout(jsonb) from public,anon;
