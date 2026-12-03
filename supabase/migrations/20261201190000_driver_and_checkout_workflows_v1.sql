-- Driver workflow, shopper receipt acknowledgement, and server-verified unified payment settlement.

create or replace function private.transition_driver_delivery_job(
  p_delivery_job_id uuid,
  p_next_status text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as 'declare
  v_job public.delivery_jobs%rowtype;
  v_order public.merchant_orders%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception ''Authentication required.'' using errcode = ''28000'';
  end if;
  select * into v_job from public.delivery_jobs where id = p_delivery_job_id for update;
  if not found or v_job.assigned_driver_user_id <> auth.uid() then
    raise exception ''This delivery is not assigned to your driver account.'' using errcode = ''42501'';
  end if;
  select * into v_order from public.merchant_orders where id = v_job.order_id for update;
  v_allowed := case v_job.status
    when ''assigned'' then p_next_status = ''driver_to_store''
    when ''driver_to_store'' then p_next_status = ''collecting''
    when ''collecting'' then p_next_status = ''out_for_delivery''
    when ''out_for_delivery'' then p_next_status = ''delivered''
    else false
  end;
  if not v_allowed then
    raise exception ''That delivery status transition is not allowed.'' using errcode = ''22023'';
  end if;
  if p_next_status = ''out_for_delivery'' and (
    v_order.status <> ''ready_for_dispatch'' or v_order.payment_status <> ''paid''
  ) then
    raise exception ''The retailer must mark this paid order ready before you collect it.'' using errcode = ''22023'';
  end if;
  update public.delivery_jobs
    set status = p_next_status,
        picked_up_at = case when p_next_status = ''out_for_delivery'' then now() else picked_up_at end,
        delivered_at = case when p_next_status = ''delivered'' then now() else delivered_at end,
        updated_at = now()
  where id = p_delivery_job_id;
  if p_next_status in (''out_for_delivery'',''delivered'') then
    update public.merchant_orders
      set status = p_next_status,
          delivered_at = case when p_next_status = ''delivered'' then now() else delivered_at end,
          updated_at = now()
    where id = v_order.id;
    insert into public.merchant_order_status_events(order_id,from_status,to_status,actor_user_id,actor_type,note)
    values (v_order.id,v_order.status,p_next_status,auth.uid(),''driver'',nullif(trim(coalesce(p_note,'''')),''''));
  end if;
  return p_next_status;
end;';
revoke all on function private.transition_driver_delivery_job(uuid,text,text) from public, anon;
grant execute on function private.transition_driver_delivery_job(uuid,text,text) to authenticated;

create or replace function public.transition_driver_delivery_job(
  p_delivery_job_id uuid,
  p_next_status text,
  p_note text default null
)
returns text
language sql
security invoker
set search_path = ''
as 'select private.transition_driver_delivery_job(p_delivery_job_id,p_next_status,p_note);';
grant execute on function public.transition_driver_delivery_job(uuid,text,text) to authenticated;
revoke all on function public.transition_driver_delivery_job(uuid,text,text) from public, anon;

create or replace function private.confirm_shopper_delivery_received(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as 'declare
  v_household_id uuid;
  v_status text;
  v_confirmed timestamptz;
begin
  select household_id,status,shopper_confirmed_at
    into v_household_id,v_status,v_confirmed
  from public.merchant_orders
  where id = p_order_id
  for update;
  if not found or not exists (
    select 1 from public.households h
    where h.id = v_household_id and h.user_id = auth.uid()
  ) then
    raise exception ''Order not found for this household.'' using errcode = ''42501'';
  end if;
  if v_status <> ''delivered'' then
    raise exception ''The delivery must be marked delivered before you confirm receipt.'' using errcode = ''22023'';
  end if;
  if v_confirmed is null then
    update public.merchant_orders
      set shopper_confirmed_at = now(), updated_at = now()
    where id = p_order_id;
    insert into public.merchant_order_status_events(order_id,from_status,to_status,actor_user_id,actor_type,note)
    values (p_order_id,''delivered'',''delivered'',auth.uid(),''shopper'',''Shopper confirmed receipt.'');
  end if;
end;';
revoke all on function private.confirm_shopper_delivery_received(uuid) from public, anon;
grant execute on function private.confirm_shopper_delivery_received(uuid) to authenticated;

create or replace function public.confirm_shopper_delivery_received(p_order_id uuid)
returns void
language sql
security invoker
set search_path = ''
as 'select private.confirm_shopper_delivery_received(p_order_id);';
grant execute on function public.confirm_shopper_delivery_received(uuid) to authenticated;
revoke all on function public.confirm_shopper_delivery_received(uuid) from public, anon;

-- Service-role only: payment webhooks must first be verified by the provider adapter.
create or replace function private.confirm_checkout_payment(
  p_payment_intent_id uuid,
  p_provider_reference text,
  p_paid_amount numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as 'declare
  v_intent public.platform_payment_intents%rowtype;
  v_session public.checkout_sessions%rowtype;
begin
  select * into v_intent
  from public.platform_payment_intents
  where id = p_payment_intent_id
  for update;
  if not found then
    raise exception ''Payment intent was not found.'' using errcode = ''22023'';
  end if;
  if v_intent.status = ''captured'' then
    if v_intent.external_reference = p_provider_reference then
      return;
    end if;
    raise exception ''Payment intent was already captured with another provider reference.'' using errcode = ''22023'';
  end if;
  if v_intent.status not in (''pending'',''requires_action'',''authorized'')
     or abs(v_intent.amount - p_paid_amount) > 0.01
     or nullif(trim(coalesce(p_provider_reference,'''')),'''') is null then
    raise exception ''Verified provider payment does not match this checkout.'' using errcode = ''22023'';
  end if;
  select * into v_session
  from public.checkout_sessions
  where id = v_intent.checkout_session_id
  for update;
  if not found or abs(v_session.total_amount - p_paid_amount) > 0.01 then
    raise exception ''Checkout total does not match the verified payment.'' using errcode = ''22023'';
  end if;
  update public.platform_payment_intents
    set status = ''captured'', external_reference = p_provider_reference,
        captured_at = now(), updated_at = now()
  where id = p_payment_intent_id;
  update public.checkout_sessions
    set status = ''paid'', updated_at = now()
  where id = v_session.id;
  update public.merchant_orders
    set payment_status = ''paid'', status = ''submitted'',
        payment_provider = v_intent.provider_code,
        payment_reference = p_provider_reference,
        paid_at = now(), updated_at = now()
  where checkout_session_id = v_session.id
    and status = ''awaiting_payment''
    and payment_status = ''awaiting_payment'';
  insert into public.merchant_order_status_events(order_id,from_status,to_status,actor_type,note)
  select id,''awaiting_payment'',''submitted'',''payment_provider'',''Payment verified for unified checkout.''
  from public.merchant_orders
  where checkout_session_id = v_session.id
    and status = ''submitted''
    and payment_status = ''paid'';
end;';
revoke all on function private.confirm_checkout_payment(uuid,text,numeric) from public, anon, authenticated;
grant execute on function private.confirm_checkout_payment(uuid,text,numeric) to service_role;

alter table public.checkout_sessions replica identity full;
alter table public.platform_payment_intents replica identity full;
do 'begin
  if exists (select 1 from pg_publication where pubname = ''supabase_realtime'') then
    begin alter publication supabase_realtime add table public.checkout_sessions; exception when duplicate_object then null; end;
  end if;
end;';
