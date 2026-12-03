create table if not exists public.merchant_subscription_plans (
  id uuid primary key default gen_random_uuid(),
  plan_code text not null unique,
  name text not null,
  description text not null default '',
  billing_interval text not null check (billing_interval in ('monthly','quarterly','yearly')),
  price_amount numeric(14,2) not null check (price_amount >= 0),
  currency_code char(3) not null default 'TZS',
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  limits jsonb not null default '{}'::jsonb check (jsonb_typeof(limits) = 'object'),
  provider_plan_reference text,
  status text not null default 'draft' check (status in ('draft','active','retired')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.merchant_subscriptions
  add column if not exists plan_id uuid references public.merchant_subscription_plans(id) on delete set null,
  add column if not exists price_amount numeric(14,2),
  add column if not exists currency_code char(3) not null default 'TZS',
  add column if not exists billing_interval text,
  add column if not exists next_billing_at timestamptz,
  add column if not exists cancelled_at timestamptz;

alter table public.merchant_subscriptions
  drop constraint if exists merchant_subscriptions_billing_interval_check;
alter table public.merchant_subscriptions
  add constraint merchant_subscriptions_billing_interval_check
  check (billing_interval is null or billing_interval in ('monthly','quarterly','yearly'));

create table if not exists public.merchant_subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.merchant_subscriptions(id) on delete cascade,
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  plan_code text not null,
  amount numeric(14,2) not null check (amount >= 0),
  currency_code char(3) not null default 'TZS',
  status text not null default 'pending' check (status in ('pending','paid','failed','void','refunded')),
  billing_provider text,
  external_invoice_id text,
  provider_reference text,
  due_at timestamptz,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint merchant_subscription_invoices_period_check
    check (period_end is null or period_start is null or period_end > period_start)
);

create unique index if not exists merchant_subscription_invoices_provider_uidx
  on public.merchant_subscription_invoices(billing_provider, external_invoice_id)
  where billing_provider is not null and external_invoice_id is not null;

create index if not exists merchant_subscription_invoices_retailer_created_idx
  on public.merchant_subscription_invoices(retailer_id, created_at desc);

create index if not exists merchant_subscription_invoices_subscription_created_idx
  on public.merchant_subscription_invoices(subscription_id, created_at desc);

create index if not exists merchant_subscription_plans_active_sort_idx
  on public.merchant_subscription_plans(sort_order, plan_code)
  where status = 'active';

alter table public.merchant_subscription_plans enable row level security;
alter table public.merchant_subscription_invoices enable row level security;

drop policy if exists merchant_subscription_plans_select_active on public.merchant_subscription_plans;
create policy merchant_subscription_plans_select_active
  on public.merchant_subscription_plans
  for select to authenticated
  using (status = 'active');

drop policy if exists merchant_subscription_invoices_select_owner_admin on public.merchant_subscription_invoices;
create policy merchant_subscription_invoices_select_owner_admin
  on public.merchant_subscription_invoices
  for select to authenticated
  using (
    private.has_retailer_role(retailer_id, array['owner','admin']::text[])
  );

revoke all on public.merchant_subscription_plans from anon, authenticated;
revoke all on public.merchant_subscription_invoices from anon, authenticated;
grant select on public.merchant_subscription_plans to authenticated;
grant select on public.merchant_subscription_invoices to authenticated;
grant all on public.merchant_subscription_plans to service_role;
grant all on public.merchant_subscription_invoices to service_role;

comment on table public.merchant_subscription_plans is
  'Platform-controlled merchant plan catalogue. No plan is visible until explicitly activated by the platform.';
comment on table public.merchant_subscription_invoices is
  'Immutable-to-merchants invoice ledger for recurring merchant subscription billing. Writes are restricted to trusted billing services.';
comment on column public.merchant_subscriptions.price_amount is
  'Price snapshot for the currently assigned plan; null until a real plan and price are approved.';
