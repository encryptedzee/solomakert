-- Explicit opt-in for shopper behaviour analytics, and small-cohort suppression.
alter table public.profiles
  add column if not exists shopper_analytics_consent boolean not null default false,
  add column if not exists shopper_analytics_consent_updated_at timestamptz;

comment on column public.profiles.shopper_analytics_consent is
  'Whether this signed-in shopper explicitly opted in to pseudonymous, aggregated retailer demand analytics.';
comment on column public.profiles.shopper_analytics_consent_updated_at is
  'Timestamp of the shopper analytics consent decision.';

create index if not exists shopper_events_retailer_occurred_at_idx
  on public.shopper_events (retailer_id, occurred_at desc);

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
  having count(distinct e.session_id) >= 5
  order by 1,2;
end;
$function$;
