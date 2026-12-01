-- Persist the hosted provider checkout URL and enforce one active
-- payment attempt per multi-merchant checkout.
alter table public.platform_payment_intents
  add column if not exists checkout_url text;

create unique index if not exists platform_payment_intents_one_open_per_checkout_uidx
  on public.platform_payment_intents(checkout_session_id)
  where status in ('pending','requires_action','authorized');

comment on column public.platform_payment_intents.checkout_url is
  'Hosted payment URL returned by the configured provider. Never store card or wallet PIN data here.';

-- Edge Functions use the service-role client through PostgREST. The underlying
-- confirmation routine stays private and service-role-only; this public wrapper
-- makes that controlled server-side call available without granting clients
-- direct access to the private schema.
create or replace function public.confirm_checkout_payment(
  p_payment_intent_id uuid,
  p_provider_reference text,
  p_paid_amount numeric
)
returns void
language sql
security definer
set search_path = ''
as $function$
  select private.confirm_checkout_payment(
    p_payment_intent_id,
    p_provider_reference,
    p_paid_amount
  );
$function$;

revoke all on function public.confirm_checkout_payment(uuid,text,numeric) from public, anon, authenticated;
grant execute on function public.confirm_checkout_payment(uuid,text,numeric) to service_role;
