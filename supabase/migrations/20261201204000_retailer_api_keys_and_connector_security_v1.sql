-- One merchant connection API per platform, with hashed credentials and explicit scopes.
create table if not exists public.retailer_api_keys (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  label text not null,
  key_prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default array['catalog:write','pricing:write','inventory:write','orders:read','orders:write']::text[],
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  check (length(trim(label)) between 2 and 80),
  check (key_prefix like 'sbm_live_%'),
  check (cardinality(scopes) > 0)
);
create index if not exists retailer_api_keys_retailer_created_idx
  on public.retailer_api_keys(retailer_id,created_at desc);
create index if not exists retailer_api_keys_active_prefix_idx
  on public.retailer_api_keys(key_prefix)
  where revoked_at is null;

alter table public.retailer_api_keys enable row level security;
drop policy if exists retailer_api_keys_deny_client on public.retailer_api_keys;
create policy retailer_api_keys_deny_client
on public.retailer_api_keys for all to anon,authenticated
using (false) with check (false);
revoke all on public.retailer_api_keys from anon,authenticated;
grant all on public.retailer_api_keys to service_role;

-- API key order updates are scoped to the key's retailer and follow the same
-- paid-order state machine as the merchant portal.
create or replace function private.transition_merchant_order_from_api(
  p_api_key_hash text,
  p_order_id uuid,
  p_next_status text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as 'declare
  v_key public.retailer_api_keys%rowtype;
  v_order public.merchant_orders%rowtype;
  v_allowed boolean := false;
begin
  select * into v_key
  from public.retailer_api_keys
  where key_hash=p_api_key_hash
    and revoked_at is null
    and (expires_at is null or expires_at>now())
    and ''orders:write''=any(scopes)
  for update;
  if not found then
    raise exception ''API key is invalid, expired or missing orders:write scope.'' using errcode = ''42501'';
  end if;

  select * into v_order
  from public.merchant_orders
  where id=p_order_id and retailer_id=v_key.retailer_id
  for update;
  if not found then
    raise exception ''Order was not found for this merchant.'' using errcode = ''42501'';
  end if;

  v_allowed:=case v_order.status
    when ''submitted'' then p_next_status in (''accepted'',''rejected'')
    when ''accepted'' then p_next_status in (''preparing'',''cancelled'')
    when ''preparing'' then p_next_status=''ready_for_dispatch''
    when ''ready_for_dispatch'' then
      (p_next_status=''out_for_delivery'' and v_order.fulfillment_type=''delivery'')
      or (p_next_status=''delivered'' and v_order.fulfillment_type=''pickup'')
    when ''out_for_delivery'' then p_next_status=''delivered''
    else false
  end;
  if not v_allowed then
    raise exception ''That order status transition is not allowed.'' using errcode = ''22023'';
  end if;
  if v_order.payment_status<>''paid'' then
    raise exception ''The merchant can only process an order after verified payment.'' using errcode = ''22023'';
  end if;
  if p_next_status=''out_for_delivery'' and not exists (
    select 1 from public.delivery_jobs d
    where d.order_id=p_order_id and d.assigned_driver_user_id is not null
  ) then
    raise exception ''Assign a driver before dispatch.'' using errcode = ''22023'';
  end if;

  update public.merchant_orders
    set status=p_next_status,
        accepted_at=case when p_next_status=''accepted'' then now() else accepted_at end,
        delivered_at=case when p_next_status=''delivered'' then now() else delivered_at end,
        updated_at=now()
  where id=p_order_id;

  insert into public.merchant_order_status_events(order_id,from_status,to_status,actor_type,note)
  values (p_order_id,v_order.status,p_next_status,''merchant'',
    coalesce(nullif(trim(coalesce(p_note,'''')),''''),''Updated through merchant API key ''||v_key.key_prefix));

  if p_next_status=''out_for_delivery'' then
    update public.delivery_jobs set status=''out_for_delivery'',picked_up_at=coalesce(picked_up_at,now()),updated_at=now()
    where order_id=p_order_id;
  elsif p_next_status=''delivered'' then
    update public.delivery_jobs set status=''delivered'',delivered_at=now(),updated_at=now()
    where order_id=p_order_id;
  elsif p_next_status in (''rejected'',''cancelled'') then
    update public.delivery_jobs set status=''cancelled'',updated_at=now()
    where order_id=p_order_id;
  end if;

  update public.retailer_api_keys set last_used_at=now() where id=v_key.id;
  return p_next_status;
end;';
revoke all on function private.transition_merchant_order_from_api(text,uuid,text,text) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.transition_merchant_order_from_api(text,uuid,text,text) to service_role;
