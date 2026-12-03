alter table public.platform_payment_intents
  add column if not exists settlement_split_snapshot jsonb not null default '[]'::jsonb;

alter table public.platform_payment_intents
  drop constraint if exists platform_payment_intents_settlement_split_snapshot_check;

alter table public.platform_payment_intents
  add constraint platform_payment_intents_settlement_split_snapshot_check
  check (jsonb_typeof(settlement_split_snapshot) = 'array');

comment on column public.platform_payment_intents.settlement_split_snapshot is
  'Restricted audit snapshot of merchant order values and provider subaccount split ratios sent when the hosted payment was initiated. Provider fees may reduce net settlement and are not represented as merchant gross order values.';
