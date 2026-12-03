-- Make unified checkout retries safe: one idempotency key per household and request.
alter table public.checkout_sessions
  add column if not exists idempotency_key text,
  add column if not exists request_fingerprint text;

create unique index if not exists checkout_sessions_household_idempotency_uidx
  on public.checkout_sessions(household_id, idempotency_key)
  where idempotency_key is not null;

create or replace function private.place_merchant_checkout_idempotent(
  p_baskets jsonb,
  p_idempotency_key text
)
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
as $function$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_existing public.checkout_sessions%rowtype;
  v_created record;
  v_fingerprint text;
begin
  if v_user_id is null then
    raise exception 'Sign in before checkout.' using errcode = '28000';
  end if;

  if p_idempotency_key is null
     or length(trim(p_idempotency_key)) < 16
     or length(trim(p_idempotency_key)) > 128 then
    raise exception 'A valid checkout idempotency key is required.' using errcode = '22023';
  end if;

  select h.id
    into v_household_id
  from public.households h
  where h.user_id = v_user_id;

  if v_household_id is null then
    raise exception 'Set up your household before checkout.' using errcode = '22023';
  end if;

  v_fingerprint := pg_catalog.md5(p_baskets::text);

  -- Serialize attempts with the same household/key before checking or creating.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_household_id::text || ':' || p_idempotency_key, 0)
  );

  select cs.*
    into v_existing
  from public.checkout_sessions cs
  where cs.household_id = v_household_id
    and cs.idempotency_key = p_idempotency_key
  for update;

  if found then
    if v_existing.request_fingerprint is distinct from v_fingerprint then
      raise exception 'This checkout key was already used for a different basket or fulfilment selection.'
        using errcode = '22023';
    end if;

    return query
    select
      v_existing.id,
      v_existing.checkout_code,
      (select count(*)::integer
       from public.merchant_orders mo
       where mo.checkout_session_id = v_existing.id),
      v_existing.subtotal,
      coalesce(v_existing.delivery_total, 0),
      v_existing.total_amount;
    return;
  end if;

  -- The existing function validates every merchant basket and creates the
  -- child orders + checkout session in one database transaction.
  select *
    into v_created
  from private.place_merchant_checkout(p_baskets);

  if v_created.checkout_session_id is null then
    raise exception 'The checkout session could not be created.' using errcode = '22023';
  end if;

  update public.checkout_sessions cs
    set idempotency_key = p_idempotency_key,
        request_fingerprint = v_fingerprint,
        updated_at = now()
  where cs.id = v_created.checkout_session_id
    and cs.household_id = v_household_id;

  if not found then
    raise exception 'The checkout session could not be linked to this request.' using errcode = '22023';
  end if;

  return query
  select
    v_created.checkout_session_id,
    v_created.checkout_code,
    v_created.merchant_order_count,
    v_created.subtotal,
    v_created.delivery_total,
    v_created.total_amount;
end;
$function$;

revoke all on function private.place_merchant_checkout_idempotent(jsonb, text) from public, anon;
grant execute on function private.place_merchant_checkout_idempotent(jsonb, text) to authenticated;

-- Remove the non-idempotent public entry points. The authenticated client must
-- use the two-argument wrapper below.
revoke all on function private.place_merchant_checkout(jsonb) from public, anon, authenticated;
revoke all on function public.place_merchant_checkout(jsonb) from public, anon, authenticated;

create or replace function public.place_merchant_checkout(
  p_baskets jsonb,
  p_idempotency_key text
)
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
as $function$
  select *
  from private.place_merchant_checkout_idempotent(p_baskets, p_idempotency_key);
$function$;

revoke all on function public.place_merchant_checkout(jsonb, text) from public, anon;
grant execute on function public.place_merchant_checkout(jsonb, text) to authenticated;
