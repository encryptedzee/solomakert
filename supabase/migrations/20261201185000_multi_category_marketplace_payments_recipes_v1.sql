-- Solo Basket: multi-category marketplace and unified commerce payment foundation.
-- Additive schema; merchant integration, payment providers and customer data remain partner-driven.

alter table public.retailer_memberships
  drop constraint if exists retailer_memberships_role_check;
alter table public.retailer_memberships
  add constraint retailer_memberships_role_check
  check (role = any (array[
    'owner','admin','manager','catalog_manager','analyst','integration_manager',
    'order_manager','delivery_manager','driver','support_agent','staff'
  ]::text[]));

alter table public.retailers
  add column if not exists logo_url text,
  add column if not exists cover_image_url text,
  add column if not exists public_phone text,
  add column if not exists public_email text,
  add column if not exists default_language text not null default 'en',
  add column if not exists business_timezone text not null default 'Africa/Dar_es_Salaam';

alter table public.product_categories
  add column if not exists vertical_code text not null default 'general',
  add column if not exists description text,
  add column if not exists icon_key text;

alter table public.product_categories
  drop constraint if exists product_categories_vertical_code_check;
alter table public.product_categories
  add constraint product_categories_vertical_code_check
  check (vertical_code in ('grocery','restaurant','fashion','electronics','beauty','home_living','services','general'));

alter table public.retailer_products
  add column if not exists parent_product_id uuid references public.retailer_products(id) on delete set null,
  add column if not exists listing_type text not null default 'product',
  add column if not exists attributes jsonb not null default '{}'::jsonb,
  add column if not exists image_urls jsonb not null default '[]'::jsonb,
  add column if not exists short_description text,
  add column if not exists sort_order integer not null default 0,
  add column if not exists is_featured boolean not null default false;

alter table public.retailer_products
  drop constraint if exists retailer_products_listing_type_check;
alter table public.retailer_products
  add constraint retailer_products_listing_type_check
  check (listing_type in ('product','prepared_meal','grocery','fashion_item','digital_item','service','other'));

alter table public.retailer_products
  drop constraint if exists retailer_products_attributes_object_check;
alter table public.retailer_products
  add constraint retailer_products_attributes_object_check
  check (jsonb_typeof(attributes) = 'object');

alter table public.retailer_products
  drop constraint if exists retailer_products_image_urls_array_check;
alter table public.retailer_products
  add constraint retailer_products_image_urls_array_check
  check (jsonb_typeof(image_urls) = 'array');

create index if not exists retailer_products_parent_idx
  on public.retailer_products(parent_product_id)
  where parent_product_id is not null;
create index if not exists retailer_products_vertical_listing_idx
  on public.retailer_products(retailer_id, listing_type, is_published, is_active);
create index if not exists product_categories_vertical_parent_idx
  on public.product_categories(vertical_code, parent_id, sort_order);

-- A merchant owns its storefront profile and public presentation.
create table if not exists public.merchant_storefronts (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null unique references public.retailers(id) on delete cascade,
  slug text not null unique,
  display_name text not null,
  tagline text,
  about text,
  logo_url text,
  cover_image_url text,
  primary_vertical text not null default 'general'
    check (primary_vertical in ('grocery','restaurant','fashion','electronics','beauty','home_living','services','general')),
  public_phone text,
  public_email text,
  website_url text,
  social_links jsonb not null default '{}'::jsonb check (jsonb_typeof(social_links) = 'object'),
  business_hours jsonb not null default '{}'::jsonb check (jsonb_typeof(business_hours) = 'object'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.merchant_storefronts enable row level security;
drop policy if exists merchant_storefronts_public_or_team_read on public.merchant_storefronts;
create policy merchant_storefronts_public_or_team_read
on public.merchant_storefronts for select to anon, authenticated
using (
  (is_published and exists (
    select 1 from public.retailers r where r.id = merchant_storefronts.retailer_id and r.status = 'active'
  ))
  or private.has_retailer_role(retailer_id, null::text[])
);
drop policy if exists merchant_storefronts_team_insert on public.merchant_storefronts;
create policy merchant_storefronts_team_insert
on public.merchant_storefronts for insert to authenticated
with check (
  private.has_retailer_role(retailer_id, array['owner','admin','manager'])
);
drop policy if exists merchant_storefronts_team_update on public.merchant_storefronts;
create policy merchant_storefronts_team_update
on public.merchant_storefronts for update to authenticated
using (private.has_retailer_role(retailer_id, array['owner','admin','manager']))
with check (private.has_retailer_role(retailer_id, array['owner','admin','manager']));
grant select on public.merchant_storefronts to anon, authenticated;
grant insert, update on public.merchant_storefronts to authenticated;

-- Variants are first-class retailer products. Each SKU can have its own price and stock.
-- Examples: shirt / size M / colour navy, shoes / size 42, or meal / serving size large.
create table if not exists public.retailer_product_option_groups (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  retailer_product_id uuid not null references public.retailer_products(id) on delete cascade,
  name text not null,
  selection_type text not null default 'single' check (selection_type in ('single','multiple')),
  minimum_selected smallint not null default 0 check (minimum_selected >= 0),
  maximum_selected smallint not null default 1 check (maximum_selected >= 1),
  is_required boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (minimum_selected <= maximum_selected)
);
create index if not exists retailer_product_option_groups_product_idx
  on public.retailer_product_option_groups(retailer_product_id, sort_order);

create table if not exists public.retailer_product_options (
  id uuid primary key default gen_random_uuid(),
  option_group_id uuid not null references public.retailer_product_option_groups(id) on delete cascade,
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  name text not null,
  price_delta numeric(14,2) not null default 0,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists retailer_product_options_group_idx
  on public.retailer_product_options(option_group_id, sort_order);

alter table public.retailer_product_option_groups enable row level security;
alter table public.retailer_product_options enable row level security;

drop policy if exists retailer_product_option_groups_public_or_team on public.retailer_product_option_groups;
create policy retailer_product_option_groups_public_or_team
on public.retailer_product_option_groups for select to anon, authenticated
using (
  private.has_retailer_role(retailer_id, null::text[])
  or exists (
    select 1 from public.retailer_products rp
    join public.retailers r on r.id = rp.retailer_id
    where rp.id = retailer_product_option_groups.retailer_product_id
      and rp.retailer_id = retailer_product_option_groups.retailer_id
      and rp.is_active and rp.is_published and r.status = 'active'
  )
);
drop policy if exists retailer_product_option_groups_team_write on public.retailer_product_option_groups;
create policy retailer_product_option_groups_team_write
on public.retailer_product_option_groups for all to authenticated
using (private.has_retailer_role(retailer_id, array['owner','admin','manager','catalog_manager']))
with check (private.has_retailer_role(retailer_id, array['owner','admin','manager','catalog_manager']));

drop policy if exists retailer_product_options_public_or_team on public.retailer_product_options;
create policy retailer_product_options_public_or_team
on public.retailer_product_options for select to anon, authenticated
using (
  private.has_retailer_role(retailer_id, null::text[])
  or exists (
    select 1 from public.retailer_product_option_groups g
    join public.retailer_products rp on rp.id = g.retailer_product_id and rp.retailer_id = g.retailer_id
    join public.retailers r on r.id = rp.retailer_id
    where g.id = retailer_product_options.option_group_id
      and g.retailer_id = retailer_product_options.retailer_id
      and rp.is_active and rp.is_published and r.status = 'active'
  )
);
drop policy if exists retailer_product_options_team_write on public.retailer_product_options;
create policy retailer_product_options_team_write
on public.retailer_product_options for all to authenticated
using (private.has_retailer_role(retailer_id, array['owner','admin','manager','catalog_manager']))
with check (private.has_retailer_role(retailer_id, array['owner','admin','manager','catalog_manager']));

-- Recipes can be platform/community recipes or restaurant/merchant-published recipes.
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid references public.retailers(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  slug text,
  description text,
  cuisine text,
  meal_type text not null default 'other',
  prep_minutes integer check (prep_minutes is null or prep_minutes >= 0),
  cook_minutes integer check (cook_minutes is null or cook_minutes >= 0),
  default_servings smallint not null default 2 check (default_servings between 1 and 100),
  instructions jsonb not null default '[]'::jsonb check (jsonb_typeof(instructions) = 'array'),
  image_urls jsonb not null default '[]'::jsonb check (jsonb_typeof(image_urls) = 'array'),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists recipes_retailer_status_idx
  on public.recipes(retailer_id,status,created_at desc);
create index if not exists recipes_creator_status_idx
  on public.recipes(created_by,status,created_at desc);

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  product_id uuid references public.product_catalog(id) on delete set null,
  ingredient_name text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  unit text not null,
  is_optional boolean not null default false,
  preparation_note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists recipe_ingredients_recipe_idx
  on public.recipe_ingredients(recipe_id,sort_order);
create index if not exists recipe_ingredients_product_idx
  on public.recipe_ingredients(product_id) where product_id is not null;

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
drop policy if exists recipes_public_or_owner_read on public.recipes;
create policy recipes_public_or_owner_read
on public.recipes for select to anon, authenticated
using (
  status = 'published'
  or created_by = (select auth.uid())
  or (retailer_id is not null and private.has_retailer_role(retailer_id,null::text[]))
);
drop policy if exists recipes_owner_insert on public.recipes;
create policy recipes_owner_insert
on public.recipes for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (retailer_id is null or private.has_retailer_role(retailer_id,array['owner','admin','manager']))
);
drop policy if exists recipes_owner_update on public.recipes;
create policy recipes_owner_update
on public.recipes for update to authenticated
using (
  created_by = (select auth.uid())
  or (retailer_id is not null and private.has_retailer_role(retailer_id,array['owner','admin','manager']))
)
with check (
  created_by = (select auth.uid())
  or (retailer_id is not null and private.has_retailer_role(retailer_id,array['owner','admin','manager']))
);
drop policy if exists recipes_owner_delete on public.recipes;
create policy recipes_owner_delete
on public.recipes for delete to authenticated
using (
  created_by = (select auth.uid())
  or (retailer_id is not null and private.has_retailer_role(retailer_id,array['owner','admin','manager']))
);

drop policy if exists recipe_ingredients_public_or_owner_read on public.recipe_ingredients;
create policy recipe_ingredients_public_or_owner_read
on public.recipe_ingredients for select to anon, authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.status = 'published'
        or r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,null::text[]))
      )
  )
);
drop policy if exists recipe_ingredients_owner_write on public.recipe_ingredients;
create policy recipe_ingredients_owner_write
on public.recipe_ingredients for all to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,array['owner','admin','manager']))
      )
  )
)
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,array['owner','admin','manager']))
      )
  )
);

grant select on public.recipes, public.recipe_ingredients to anon, authenticated;
grant insert, update, delete on public.recipes, public.recipe_ingredients to authenticated;
grant select on public.retailer_product_option_groups, public.retailer_product_options to anon, authenticated;
grant insert, update, delete on public.retailer_product_option_groups, public.retailer_product_options to authenticated;

-- A unified checkout can include sub-orders from several merchants while the shopper pays once.
create table if not exists public.checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  checkout_code text not null unique,
  household_id uuid not null references public.households(id) on delete restrict,
  status text not null default 'created'
    check (status in ('created','awaiting_payment','paid','partially_fulfilled','completed','cancelled','payment_failed')),
  currency_code char(3) not null default 'TZS',
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  delivery_total numeric(14,2),
  total_amount numeric(14,2) not null check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.merchant_orders
  add column if not exists checkout_session_id uuid references public.checkout_sessions(id) on delete set null;
create index if not exists merchant_orders_checkout_session_idx
  on public.merchant_orders(checkout_session_id) where checkout_session_id is not null;
alter table public.checkout_sessions enable row level security;
drop policy if exists checkout_sessions_owner_or_merchant_read on public.checkout_sessions;
create policy checkout_sessions_owner_or_merchant_read
on public.checkout_sessions for select to authenticated
using (
  exists (
    select 1 from public.households h
    where h.id = checkout_sessions.household_id and h.user_id = (select auth.uid())
  )
  or exists (
    select 1 from public.merchant_orders o
    where o.checkout_session_id = checkout_sessions.id
      and private.has_retailer_role(o.retailer_id,array['owner','admin','manager','order_manager','analyst'])
  )
);
grant select on public.checkout_sessions to authenticated;

-- One payment layer for card, wallet and mobile-money methods. No raw card/PIN data is stored.
create table if not exists public.platform_payment_intents (
  id uuid primary key default gen_random_uuid(),
  checkout_session_id uuid not null references public.checkout_sessions(id) on delete cascade,
  provider_code text not null,
  payment_method text not null
    check (payment_method in ('card','mobile_money','bank_transfer','wallet','other')),
  status text not null default 'pending'
    check (status in ('pending','requires_action','authorized','captured','failed','cancelled','partially_refunded','refunded')),
  currency_code char(3) not null default 'TZS',
  amount numeric(14,2) not null check (amount > 0),
  external_reference text,
  idempotency_key text not null unique,
  failure_code text,
  failure_message text,
  authorized_at timestamptz,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists platform_payment_intents_checkout_idx
  on public.platform_payment_intents(checkout_session_id,created_at desc);

create table if not exists public.merchant_payment_destinations (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  provider_code text not null,
  destination_type text not null check (destination_type in ('bank_account','mobile_money','provider_balance','other')),
  external_destination_token text not null,
  display_label text not null,
  currency_code char(3) not null default 'TZS',
  status text not null default 'pending_verification'
    check (status in ('pending_verification','active','suspended','removed')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(retailer_id,provider_code,external_destination_token)
);
create index if not exists merchant_payment_destinations_retailer_idx
  on public.merchant_payment_destinations(retailer_id,status);

create table if not exists public.platform_payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_code text not null,
  provider_event_id text not null,
  event_type text not null,
  payment_intent_id uuid references public.platform_payment_intents(id) on delete set null,
  processed_at timestamptz,
  processing_error text,
  created_at timestamptz not null default now(),
  unique(provider_code,provider_event_id)
);

alter table public.platform_payment_intents enable row level security;
alter table public.merchant_payment_destinations enable row level security;
alter table public.platform_payment_webhook_events enable row level security;
drop policy if exists platform_payment_intents_owner_read on public.platform_payment_intents;
create policy platform_payment_intents_owner_read
on public.platform_payment_intents for select to authenticated
using (
  exists (
    select 1 from public.checkout_sessions cs
    join public.households h on h.id = cs.household_id
    where cs.id = platform_payment_intents.checkout_session_id
      and h.user_id = (select auth.uid())
  )
);
drop policy if exists merchant_payment_destinations_owner_read on public.merchant_payment_destinations;
create policy merchant_payment_destinations_owner_read
on public.merchant_payment_destinations for select to authenticated
using (private.has_retailer_role(retailer_id,array['owner','admin']));
revoke all on public.platform_payment_webhook_events from anon, authenticated;
revoke all on public.platform_payment_intents from anon, authenticated;
revoke all on public.merchant_payment_destinations from anon, authenticated;
grant select on public.platform_payment_intents to authenticated;
grant select on public.merchant_payment_destinations to authenticated;
grant usage on schema public to anon, authenticated;

-- Capture shopper confirmation of delivery as a separate verified event.
alter table public.merchant_orders
  add column if not exists shopper_confirmed_at timestamptz,
  add column if not exists delivery_instructions text;

create index if not exists merchant_order_status_actor_idx
  on public.merchant_order_status_events(actor_user_id,occurred_at desc)
  where actor_user_id is not null;

-- Cover the new foreign keys reported by the database advisor.
create index if not exists merchant_order_items_product_id_idx
  on public.merchant_order_items(product_id) where product_id is not null;
create index if not exists merchant_order_items_retailer_product_id_idx
  on public.merchant_order_items(retailer_product_id) where retailer_product_id is not null;
create index if not exists merchant_orders_basket_id_idx
  on public.merchant_orders(basket_id) where basket_id is not null;
