-- Public RPC wrapper for authenticated Edge Function calls using a service-role client.
create or replace function public.transition_merchant_order_from_api(
  p_api_key_hash text,
  p_order_id uuid,
  p_next_status text,
  p_note text default null
)
returns text
language sql
security invoker
set search_path = ''
as 'select private.transition_merchant_order_from_api(p_api_key_hash,p_order_id,p_next_status,p_note);';
revoke all on function public.transition_merchant_order_from_api(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.transition_merchant_order_from_api(text,uuid,text,text) to service_role;
