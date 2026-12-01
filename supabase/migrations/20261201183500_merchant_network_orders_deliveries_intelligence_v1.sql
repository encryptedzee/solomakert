-- Solo Basket: merchant network, transactional order lifecycle, delivery tracking and intelligence RPCs.
-- Additive migration: preserves existing shopper data, catalogue and RLS policies.

alter table public.retailers
  add column if not exists merchant_type text not null default 'supermarket',
  add column if not exists description text,
  add column if not exists website_url text,
  add column if not exists support_email text,
  add column if not exists onboarding_completed_at timestamptz;

do $function$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.retailers'::regclass
      and conname = 'retailers_merchant_type_check'
  ) then
    alter table public.retailers
      add constraint retailers_merchant_type_check
      check (merchant_type in ('supermarket', 'grocery_store', 'restaurant', 'prepared_food', 'retail_store', 'other'));
  end if;
end
$function$;

-- Orders are created only by the server-side RPC after revalidating the basket
-- against the selected merchant's currently published prices.
create table if not exists public.merchant_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  household_id uuid not null references public.households(id) on delete restrict,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  basket_id uuid references public.baskets(id) on delete set null,
  fulfillment_type text not null check (fulfillment_type in ('delivery', 'pickup')),
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','submitted','accepted','rejected','preparing','ready_for_dispatch','out_for_delivery','delivered','cancelled','payment_failed')),
  payment_status text not null default 'awaiting_payment'
    check (payment_status in ('awaiting_payment','paid','failed','refunded')),
  currency_code char(3) not null default 'TZS',
  subtotal numeric(14,2) not null check (subtotal >= 0),
  delivery_fee numeric(14,2),
  total_amount numeric(14,2),
  delivery_address jsonb not null default '{}'::jsonb check (jsonb_typeof(delivery_address) = 'object'),
  customer_note text,
  payment_provider text,
  payment_reference text,
  paid_at timestamptz,
  accepted_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (delivery_fee is null or delivery_fee >= 0),
  check (total_amount is null or total_amount >= 0),
  check (
    (fulfillment_type = 'pickup' and delivery_fee = 0 and total_amount is not null)
    or fulfillment_type = 'delivery'
  )
);

create index if not exists merchant_orders_household_created_idx
  on public.merchant_orders(household_id, created_at desc);
create index if not exists merchant_orders_retailer_status_created_idx
  on public.merchant_orders(retailer_id, status, created_at desc);
create index if not exists merchant_orders_store_created_idx
  on public.merchant_orders(store_id, created_at desc);

create table if not exists public.merchant_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.merchant_orders(id) on delete cascade,
  product_id uuid references public.product_catalog(id) on delete set null,
  retailer_product_id uuid references public.retailer_products(id) on delete set null,
  item_type text not null default 'product'
    check (item_type in ('product','prepared_meal','recipe_ingredient')),
  product_name_snapshot text not null,
  retailer_sku_snapshot text,
  recipe_title_snapshot text,
  quantity numeric(12,3) not null check (quantity > 0),
  unit text not null,
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
create index if not exists merchant_order_items_order_idx
  on public.merchant_order_items(order_id);

create table if not exists public.merchant_order_status_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.merchant_orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_type text not null check (actor_type in ('shopper','merchant','payment_provider','system','driver')),
  note text,
  occurred_at timestamptz not null default now()
);
create index if not exists merchant_order_status_events_order_time_idx
  on public.merchant_order_status_events(order_id, occurred_at);

create table if not exists public.delivery_jobs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.merchant_orders(id) on delete cascade,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  status text not null default 'pending_assignment'
    check (status in ('pending_assignment','assigned','driver_to_store','collecting','out_for_delivery','delivered','failed','cancelled')),
  assigned_driver_user_id uuid references auth.users(id) on delete set null,
  assigned_driver_name text,
  assigned_driver_phone text,
  vehicle_label text,
  eta_minutes integer check (eta_minutes is null or eta_minutes between 1 and 1440),
  current_latitude double precision,
  current_longitude double precision,
  location_updated_at timestamptz,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (current_latitude is null and current_longitude is null)
    or (current_latitude between -90 and 90 and current_longitude between -180 and 180)
  )
);
create index if not exists delivery_jobs_retailer_status_idx
  on public.delivery_jobs(retailer_id, status, created_at desc);
create index if not exists delivery_jobs_driver_idx
  on public.delivery_jobs(assigned_driver_user_id, status)
  where assigned_driver_user_id is not null;

create table if not exists public.delivery_location_updates (
  id uuid primary key default gen_random_uuid(),
  delivery_job_id uuid not null references public.delivery_jobs(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_meters double precision check (accuracy_meters is null or accuracy_meters >= 0),
  heading_degrees double precision check (heading_degrees is null or heading_degrees between 0 and 360),
  speed_meters_per_second double precision check (speed_meters_per_second is null or speed_meters_per_second >= 0),
  recorded_at timestamptz not null default now()
);
create index if not exists delivery_location_updates_job_time_idx
  on public.delivery_location_updates(delivery_job_id, recorded_at desc);

create table if not exists public.merchant_subscriptions (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  plan_code text not null default 'not_selected',
  status text not null default 'not_activated'
    check (status in ('not_activated','trialing','active','past_due','cancelled','suspended')),
  billing_provider text,
  external_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (retailer_id, id)
);
create index if not exists merchant_subscriptions_retailer_status_idx
  on public.merchant_subscriptions(retailer_id, status);

-- New client-facing tables are explicitly exposed only to authenticated users.
-- RLS below still determines which tenant and household rows they can read.
alter table public.merchant_orders enable row level security;
alter table public.merchant_order_items enable row level security;
alter table public.merchant_order_status_events enable row level security;
alter table public.delivery_jobs enable row level security;
alter table public.delivery_location_updates enable row level security;
alter table public.merchant_subscriptions enable row level security;

-- A delivery driver's read permission is intentionally a narrow helper used by
-- order RLS. It exposes no location or customer data by itself.
create or replace function private.is_assigned_delivery_driver(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $
  select exists (
    select 1 from public.delivery_jobs d
    where d.order_id = p_order_id
      and d.assigned_driver_user_id = (select auth.uid())
  );
$;
revoke all on function private.is_assigned_delivery_driver(uuid) from public, anon;
grant execute on function private.is_assigned_delivery_driver(uuid) to authenticated;

drop policy if exists merchant_orders_select_authorized on public.merchant_orders;
create policy merchant_orders_select_authorized
on public.merchant_orders for select to authenticated
using (
  exists (
    select 1 from public.households h
    where h.id = merchant_orders.household_id
      and h.user_id = (select auth.uid())
  )
  or private.has_retailer_role(
    merchant_orders.retailer_id,
    array['owner','admin','manager','order_manager','delivery_manager','analyst']
  )
  or private.is_assigned_delivery_driver(merchant_orders.id)
);

drop policy if exists merchant_order_items_select_authorized on public.merchant_order_items;
create policy merchant_order_items_select_authorized
on public.merchant_order_items for select to authenticated
using (
  exists (
    select 1 from public.merchant_orders o
    where o.id = merchant_order_items.order_id
  )
);

drop policy if exists merchant_order_status_events_select_authorized on public.merchant_order_status_events;
create policy merchant_order_status_events_select_authorized
on public.merchant_order_status_events for select to authenticated
using (
  exists (
    select 1 from public.merchant_orders o
    where o.id = merchant_order_status_events.order_id
  )
);

drop policy if exists delivery_jobs_select_authorized on public.delivery_jobs;
create policy delivery_jobs_select_authorized
on public.delivery_jobs for select to authenticated
using (
  assigned_driver_user_id = (select auth.uid())
  or exists (
    select 1 from public.merchant_orders o
    where o.id = delivery_jobs.order_id
  )
);

drop policy if exists delivery_location_updates_select_authorized on public.delivery_location_updates;
create policy delivery_location_updates_select_authorized
on public.delivery_location_updates for select to authenticated
using (
  exists (
    select 1 from public.delivery_jobs d
    where d.id = delivery_location_updates.delivery_job_id
      and (
        d.assigned_driver_user_id = (select auth.uid())
        or exists (
          select 1 from public.merchant_orders o
          where o.id = d.order_id
        )
      )
  )
);

drop policy if exists merchant_subscriptions_select_owner_admin on public.merchant_subscriptions;
create policy merchant_subscriptions_select_owner_admin
on public.merchant_subscriptions for select to authenticated
using (private.has_retailer_role(retailer_id, array['owner','admin']));

-- Global product records may be added by authorised merchant catalogue teams,
-- but never by anonymous shoppers.
drop policy if exists product_catalog_insert_merchant_team on public.product_catalog;
create policy product_catalog_insert_merchant_team
on public.product_catalog for insert to authenticated
with check (
  exists (
    select 1
    from public.retailer_memberships rm
    join public.retailers r on r.id = rm.retailer_id
    where rm.user_id = (select auth.uid())
      and rm.status = 'active'
      and rm.role = any(array['owner','admin','manager','catalog_manager'])
      and r.status in ('pending','active')
  )
);
grant insert on public.product_catalog to authenticated;

-- Imports can be created and updated by catalogue-capable merchant staff.
drop policy if exists catalog_import_jobs_update_team on public.catalog_import_jobs;
create policy catalog_import_jobs_update_team
on public.catalog_import_jobs for update to authenticated
using (
  private.has_retailer_role(retailer_id, array['owner','admin','manager','catalog_manager'])
)
with check (
  private.has_retailer_role(retailer_id, array['owner','admin','manager','catalog_manager'])
);
grant update on public.catalog_import_jobs to authenticated;

-- Create an order from one retailer basket using current published prices.
-- Sample/demo basket lines are deliberately rejected.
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

  select b.household_id, b.store_id, s.retailer_id, s.currency_code
    into v_household_id, v_store_id, v_retailer_id, v_currency_code
  from public.baskets b
  join public.households h on h.id = b.household_id
  join public.stores s on s.id = b.store_id
  join public.retailers r on r.id = s.retailer_id
  where b.id = p_basket_id
    and h.user_id = v_user_id
    and s.status = 'active'
    and r.status = 'active';

  if v_household_id is null or v_store_id is null or v_retailer_id is null then
    raise exception 'This basket is not linked to an active retailer and store.' using errcode = '22023';
  end if;

  select count(*) into v_item_count
  from public.basket_items bi
  where bi.basket_id = p_basket_id;

  if v_item_count = 0 then
    raise exception 'Your basket is empty.' using errcode = '22023';
  end if;

  select count(*) into v_valid_count
  from public.basket_items bi
  join public.retailer_products rp
    on rp.id = bi.retailer_product_id
   and rp.retailer_id = v_retailer_id
   and rp.is_active = true
   and rp.is_published = true
  join public.product_catalog pc
    on pc.id = rp.product_id
   and pc.is_active = true
  join lateral (
    select sp.unit_price
    from public.store_prices sp
    where sp.store_id = v_store_id
      and sp.retailer_id = v_retailer_id
      and sp.retailer_product_id = rp.id
      and sp.valid_from <= now()
      and (sp.valid_until is null or sp.valid_until > now())
    order by sp.valid_from desc
    limit 1
  ) price on true
  where bi.basket_id = p_basket_id
    and bi.quantity > 0;

  if v_valid_count <> v_item_count then
    raise exception 'One or more basket items are not live, published products with a current store price. Refresh your basket before checkout.' using errcode = '22023';
  end if;

  select coalesce(sum(bi.quantity * price.unit_price),0)::numeric(14,2)
    into v_subtotal
  from public.basket_items bi
  join public.retailer_products rp
    on rp.id = bi.retailer_product_id
   and rp.retailer_id = v_retailer_id
   and rp.is_active = true
   and rp.is_published = true
  join public.product_catalog pc on pc.id = rp.product_id and pc.is_active = true
  join lateral (
    select sp.unit_price
    from public.store_prices sp
    where sp.store_id = v_store_id
      and sp.retailer_id = v_retailer_id
      and sp.retailer_product_id = rp.id
      and sp.valid_from <= now()
      and (sp.valid_until is null or sp.valid_until > now())
    order by sp.valid_from desc
    limit 1
  ) price on true
  where bi.basket_id = p_basket_id;

  v_delivery_fee := case when p_fulfillment_type = 'pickup' then 0 else null end;
  v_total_amount := case when p_fulfillment_type = 'pickup' then v_subtotal else null end;
  v_order_code := 'SB-' || to_char(now() at time zone 'UTC','YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));

  insert into public.merchant_orders (
    order_code, household_id, retailer_id, store_id, basket_id,
    fulfillment_type, status, payment_status, currency_code,
    subtotal, delivery_fee, total_amount, delivery_address, customer_note
  )
  values (
    v_order_code, v_household_id, v_retailer_id, v_store_id, p_basket_id,
    p_fulfillment_type, 'awaiting_payment', 'awaiting_payment', v_currency_code,
    v_subtotal, v_delivery_fee, v_total_amount,
    case when p_fulfillment_type = 'delivery' then p_delivery_address else '{}'::jsonb end,
    nullif(trim(coalesce(p_customer_note,'')),'')
  )
  returning id into v_order_id;

  for v_item in
    select bi.quantity, bi.unit,
      coalesce(nullif(rp.display_name,''),pc.name) as product_name,
      rp.product_id, rp.id as retailer_product_id, rp.retailer_sku,
      price.unit_price
    from public.basket_items bi
    join public.retailer_products rp
      on rp.id = bi.retailer_product_id
     and rp.retailer_id = v_retailer_id
     and rp.is_active = true
     and rp.is_published = true
    join public.product_catalog pc on pc.id = rp.product_id and pc.is_active = true
    join lateral (
      select sp.unit_price
      from public.store_prices sp
      where sp.store_id = v_store_id
        and sp.retailer_id = v_retailer_id
        and sp.retailer_product_id = rp.id
        and sp.valid_from <= now()
        and (sp.valid_until is null or sp.valid_until > now())
      order by sp.valid_from desc
      limit 1
    ) price on true
    where bi.basket_id = p_basket_id
  loop
    insert into public.merchant_order_items (
      order_id, product_id, retailer_product_id, product_name_snapshot,
      retailer_sku_snapshot, quantity, unit, unit_price, line_total
    )
    values (
      v_order_id, v_item.product_id, v_item.retailer_product_id, v_item.product_name,
      v_item.retailer_sku, v_item.quantity, v_item.unit, v_item.unit_price,
      round(v_item.quantity * v_item.unit_price, 2)
    );
  end loop;

  if p_fulfillment_type = 'delivery' then
    insert into public.delivery_jobs(order_id, retailer_id, status)
    values (v_order_id, v_retailer_id, 'pending_assignment');
  end if;

  insert into public.merchant_order_status_events(order_id, from_status, to_status, actor_user_id, actor_type, note)
  values (v_order_id, null, 'awaiting_payment', v_user_id, 'shopper', 'Order created; awaiting payment confirmation.');

  return query select v_order_id, v_order_code, 'awaiting_payment'::text,
    'awaiting_payment'::text, v_subtotal, v_delivery_fee, v_total_amount;
end;
$function$;

create or replace function public.place_merchant_order(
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
language sql
security invoker
set search_path = ''
as $function$
  select * from private.place_merchant_order(
    p_basket_id, p_fulfillment_type, p_delivery_address, p_customer_note
  );
$function$;
grant usage on schema private to authenticated;
grant execute on function private.place_merchant_order(uuid,text,jsonb,text) to authenticated;
grant execute on function public.place_merchant_order(uuid,text,jsonb,text) to authenticated;
revoke all on function public.place_merchant_order(uuid,text,jsonb,text) from public, anon;

-- Merchant team can quote delivery before the shopper pays.
create or replace function private.set_merchant_order_delivery_fee(
  p_order_id uuid,
  p_delivery_fee numeric,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.merchant_orders%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;
  if p_delivery_fee is null or p_delivery_fee < 0 then
    raise exception 'Enter a valid delivery fee.' using errcode = '22023';
  end if;
  select * into v_order from public.merchant_orders where id = p_order_id for update;
  if not found or not private.has_retailer_role(v_order.retailer_id, array['owner','admin','manager','order_manager','delivery_manager']) then
    raise exception 'You are not authorised to update this order.' using errcode = '42501';
  end if;
  if v_order.fulfillment_type <> 'delivery' or v_order.status <> 'awaiting_payment' then
    raise exception 'A delivery fee can only be quoted before payment.' using errcode = '22023';
  end if;
  update public.merchant_orders
    set delivery_fee = p_delivery_fee,
        total_amount = subtotal + p_delivery_fee,
        updated_at = now()
  where id = p_order_id;
  insert into public.merchant_order_status_events(order_id, from_status, to_status, actor_user_id, actor_type, note)
  values (p_order_id, v_order.status, v_order.status, auth.uid(), 'merchant',
    coalesce(nullif(trim(p_note),''),'Delivery fee quoted: ' || p_delivery_fee::text));
end;
$function$;
create or replace function public.set_merchant_order_delivery_fee(
  p_order_id uuid,
  p_delivery_fee numeric,
  p_note text default null
)
returns void
language sql
security invoker
set search_path = ''
as $function$ select private.set_merchant_order_delivery_fee(p_order_id,p_delivery_fee,p_note); $function$;
grant execute on function private.set_merchant_order_delivery_fee(uuid,numeric,text) to authenticated;
grant execute on function public.set_merchant_order_delivery_fee(uuid,numeric,text) to authenticated;
revoke all on function public.set_merchant_order_delivery_fee(uuid,numeric,text) from public, anon;

-- Payment callbacks may confirm payment only from the server-side service role.
create or replace function private.confirm_merchant_order_payment(
  p_order_id uuid,
  p_provider text,
  p_provider_reference text,
  p_paid_amount numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.merchant_orders%rowtype;
begin
  select * into v_order from public.merchant_orders where id = p_order_id for update;
  if not found or v_order.status <> 'awaiting_payment' or v_order.payment_status <> 'awaiting_payment' then
    raise exception 'Order is not awaiting payment.' using errcode = '22023';
  end if;
  if v_order.total_amount is null or p_paid_amount is null
     or abs(v_order.total_amount - p_paid_amount) > 0.01 then
    raise exception 'Verified payment amount does not match this order.' using errcode = '22023';
  end if;
  if nullif(trim(coalesce(p_provider,'')),'') is null
     or nullif(trim(coalesce(p_provider_reference,'')),'') is null then
    raise exception 'A verified provider and transaction reference are required.' using errcode = '22023';
  end if;
  update public.merchant_orders
    set payment_status = 'paid',
        status = 'submitted',
        payment_provider = p_provider,
        payment_reference = p_provider_reference,
        paid_at = now(),
        updated_at = now()
  where id = p_order_id;
  insert into public.merchant_order_status_events(order_id, from_status, to_status, actor_user_id, actor_type, note)
  values (p_order_id, 'awaiting_payment', 'submitted', null, 'payment_provider', 'Payment verified by the server-side provider callback.');
end;
$function$;
revoke all on function private.confirm_merchant_order_payment(uuid,text,text,numeric) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.confirm_merchant_order_payment(uuid,text,text,numeric) to service_role;

-- Explicit, validated state transitions for merchant order handling.
create or replace function private.transition_merchant_order(
  p_order_id uuid,
  p_next_status text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.merchant_orders%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;
  select * into v_order from public.merchant_orders where id = p_order_id for update;
  if not found or not private.has_retailer_role(v_order.retailer_id, array['owner','admin','manager','order_manager','delivery_manager']) then
    raise exception 'You are not authorised to update this order.' using errcode = '42501';
  end if;
  v_allowed := case v_order.status
    when 'submitted' then p_next_status in ('accepted','rejected')
    when 'accepted' then p_next_status in ('preparing','cancelled')
    when 'preparing' then p_next_status = 'ready_for_dispatch'
    when 'ready_for_dispatch' then
      (p_next_status = 'out_for_delivery' and v_order.fulfillment_type = 'delivery')
      or (p_next_status = 'delivered' and v_order.fulfillment_type = 'pickup')
    when 'out_for_delivery' then p_next_status = 'delivered'
    else false
  end;
  if not v_allowed then
    raise exception 'That order status transition is not allowed.' using errcode = '22023';
  end if;
  if v_order.payment_status <> 'paid' then
    raise exception 'The retailer can only process an order after payment is verified.' using errcode = '22023';
  end if;
  if p_next_status = 'out_for_delivery' and not exists (
    select 1 from public.delivery_jobs d
    where d.order_id = p_order_id and d.assigned_driver_user_id is not null
  ) then
    raise exception 'Assign a delivery driver before dispatch.' using errcode = '22023';
  end if;

  update public.merchant_orders
    set status = p_next_status,
        accepted_at = case when p_next_status = 'accepted' then now() else accepted_at end,
        delivered_at = case when p_next_status = 'delivered' then now() else delivered_at end,
        updated_at = now()
  where id = p_order_id;

  insert into public.merchant_order_status_events(order_id, from_status, to_status, actor_user_id, actor_type, note)
  values (p_order_id, v_order.status, p_next_status, auth.uid(), 'merchant', nullif(trim(coalesce(p_note,'')), ''));

  if p_next_status = 'out_for_delivery' then
    update public.delivery_jobs
      set status = 'out_for_delivery', picked_up_at = coalesce(picked_up_at,now()), updated_at = now()
    where order_id = p_order_id;
  elsif p_next_status = 'delivered' then
    update public.delivery_jobs
      set status = 'delivered', delivered_at = now(), updated_at = now()
    where order_id = p_order_id;
  elsif p_next_status in ('rejected','cancelled') then
    update public.delivery_jobs
      set status = 'cancelled', updated_at = now()
    where order_id = p_order_id;
  end if;
  return p_next_status;
end;
$function$;
create or replace function public.transition_merchant_order(
  p_order_id uuid,
  p_next_status text,
  p_note text default null
)
returns text
language sql
security invoker
set search_path = ''
as $function$ select private.transition_merchant_order(p_order_id,p_next_status,p_note); $function$;
grant execute on function private.transition_merchant_order(uuid,text,text) to authenticated;
grant execute on function public.transition_merchant_order(uuid,text,text) to authenticated;
revoke all on function public.transition_merchant_order(uuid,text,text) from public, anon;

-- Assign a real driver account and contact details before dispatch.
create or replace function private.assign_merchant_delivery_driver(
  p_order_id uuid,
  p_driver_user_id uuid,
  p_driver_name text,
  p_driver_phone text,
  p_vehicle_label text default null,
  p_eta_minutes integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.merchant_orders%rowtype;
  v_delivery_job_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;
  select * into v_order from public.merchant_orders where id = p_order_id for update;
  if not found or not private.has_retailer_role(v_order.retailer_id, array['owner','admin','manager','delivery_manager']) then
    raise exception 'You are not authorised to assign this delivery.' using errcode = '42501';
  end if;
  if v_order.fulfillment_type <> 'delivery' or v_order.status not in ('accepted','preparing','ready_for_dispatch') then
    raise exception 'This order is not ready for driver assignment.' using errcode = '22023';
  end if;
  if p_driver_user_id is null or not exists (
    select 1 from public.retailer_memberships rm
    where rm.retailer_id = v_order.retailer_id
      and rm.user_id = p_driver_user_id
      and rm.status = 'active'
      and rm.role = 'driver'
  ) then
    raise exception 'Select an active driver in this retailer team.' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_driver_name,''))) < 2 or length(trim(coalesce(p_driver_phone,''))) < 5 then
    raise exception 'Driver name and contact number are required.' using errcode = '22023';
  end if;
  update public.delivery_jobs
    set assigned_driver_user_id = p_driver_user_id,
        assigned_driver_name = trim(p_driver_name),
        assigned_driver_phone = trim(p_driver_phone),
        vehicle_label = nullif(trim(coalesce(p_vehicle_label,'')),''),
        eta_minutes = p_eta_minutes,
        status = 'assigned',
        assigned_at = now(),
        updated_at = now()
  where order_id = p_order_id
  returning id into v_delivery_job_id;
  if v_delivery_job_id is null then
    raise exception 'Delivery job was not found.' using errcode = '22023';
  end if;
  return v_delivery_job_id;
end;
$function$;
create or replace function public.assign_merchant_delivery_driver(
  p_order_id uuid,
  p_driver_user_id uuid,
  p_driver_name text,
  p_driver_phone text,
  p_vehicle_label text default null,
  p_eta_minutes integer default null
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$ select private.assign_merchant_delivery_driver(
  p_order_id,p_driver_user_id,p_driver_name,p_driver_phone,p_vehicle_label,p_eta_minutes
); $function$;
grant execute on function private.assign_merchant_delivery_driver(uuid,uuid,text,text,text,integer) to authenticated;
grant execute on function public.assign_merchant_delivery_driver(uuid,uuid,text,text,text,integer) to authenticated;
revoke all on function public.assign_merchant_delivery_driver(uuid,uuid,text,text,text,integer) from public, anon;

-- A driver can submit GPS only for a delivery assigned to their own account.
create or replace function private.record_merchant_delivery_location(
  p_delivery_job_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_meters double precision default null,
  p_heading_degrees double precision default null,
  p_speed_meters_per_second double precision default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_update_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'Invalid GPS coordinates.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.delivery_jobs d
    where d.id = p_delivery_job_id
      and d.assigned_driver_user_id = auth.uid()
      and d.status in ('assigned','driver_to_store','collecting','out_for_delivery')
  ) then
    raise exception 'This delivery is not assigned to your driver account.' using errcode = '42501';
  end if;
  insert into public.delivery_location_updates(
    delivery_job_id, latitude, longitude, accuracy_meters, heading_degrees, speed_meters_per_second
  ) values (
    p_delivery_job_id, p_latitude, p_longitude, p_accuracy_meters, p_heading_degrees, p_speed_meters_per_second
  ) returning id into v_update_id;
  update public.delivery_jobs
    set current_latitude = p_latitude,
        current_longitude = p_longitude,
        location_updated_at = now(),
        updated_at = now()
  where id = p_delivery_job_id;
  return v_update_id;
end;
$function$;
create or replace function public.record_merchant_delivery_location(
  p_delivery_job_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_meters double precision default null,
  p_heading_degrees double precision default null,
  p_speed_meters_per_second double precision default null
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$ select private.record_merchant_delivery_location(
  p_delivery_job_id,p_latitude,p_longitude,p_accuracy_meters,p_heading_degrees,p_speed_meters_per_second
); $function$;
grant execute on function private.record_merchant_delivery_location(uuid,double precision,double precision,double precision,double precision,double precision) to authenticated;
grant execute on function public.record_merchant_delivery_location(uuid,double precision,double precision,double precision,double precision,double precision) to authenticated;
revoke all on function public.record_merchant_delivery_location(uuid,double precision,double precision,double precision,double precision,double precision) from public, anon;

-- The intelligence RPC returns only consented, aggregated events to authorised merchant roles.
create or replace function private.get_merchant_intelligence(
  p_retailer_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  event_day date,
  event_name text,
  event_count bigint,
  unique_sessions bigint,
  unique_products bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.has_retailer_role(
    p_retailer_id, array['owner','admin','manager','analyst']
  ) then
    raise exception 'You are not authorised to view this merchant intelligence.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > interval '93 days' then
    raise exception 'Choose a valid reporting range of up to 93 days.' using errcode = '22023';
  end if;
  return query
  select
    (e.occurred_at at time zone 'Africa/Dar_es_Salaam')::date,
    e.event_name,
    count(*)::bigint,
    count(distinct e.session_id)::bigint,
    count(distinct e.retailer_product_id)::bigint
  from public.shopper_events e
  where e.retailer_id = p_retailer_id
    and e.consent_status = 'granted'
    and e.occurred_at >= p_from
    and e.occurred_at < p_to
  group by 1,2
  order by 1,2;
end;
$function$;
create or replace function public.get_merchant_intelligence(
  p_retailer_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  event_day date,
  event_name text,
  event_count bigint,
  unique_sessions bigint,
  unique_products bigint
)
language sql
stable
security invoker
set search_path = ''
as $function$ select * from private.get_merchant_intelligence(p_retailer_id,p_from,p_to); $function$;
grant execute on function private.get_merchant_intelligence(uuid,timestamptz,timestamptz) to authenticated;
grant execute on function public.get_merchant_intelligence(uuid,timestamptz,timestamptz) to authenticated;
revoke all on function public.get_merchant_intelligence(uuid,timestamptz,timestamptz) from public, anon;

-- New public-schema tables are deliberately given only authenticated SELECT access.
-- Browser writes are limited to the narrowly validated RPCs above.
revoke all on public.merchant_orders, public.merchant_order_items,
  public.merchant_order_status_events, public.delivery_jobs,
  public.delivery_location_updates, public.merchant_subscriptions
from anon, authenticated;
grant select on public.merchant_orders, public.merchant_order_items,
  public.merchant_order_status_events, public.delivery_jobs,
  public.delivery_location_updates, public.merchant_subscriptions
to authenticated;

-- Realtime publication is optional during local development; add tables when the
-- Supabase publication exists. Duplicate publication entries are harmless.
do $function$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.merchant_orders; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.merchant_order_status_events; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.delivery_jobs; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.delivery_location_updates; exception when duplicate_object then null; end;
  end if;
end
$function$;
