create table if not exists public.payment_settlement_split_audits (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.platform_payment_intents(id) on delete cascade,
  settlement_split_snapshot jsonb not null check (jsonb_typeof(settlement_split_snapshot) = 'array'),
  created_at timestamptz not null default now(),
  unique(payment_intent_id)
);

alter table public.payment_settlement_split_audits enable row level security;
revoke all on public.payment_settlement_split_audits from public, anon, authenticated;
grant all on public.payment_settlement_split_audits to service_role;

comment on table public.payment_settlement_split_audits is
  'Private service-role-only audit record of merchant settlement split weights sent to the payment provider. Shopper-facing payment intent reads cannot expose merchant settlement allocations.';

alter table public.platform_payment_intents
  drop constraint if exists platform_payment_intents_settlement_split_snapshot_check,
  drop column if exists settlement_split_snapshot;
