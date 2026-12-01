create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  retailer_id uuid references public.retailers(id) on delete cascade,
  order_id uuid references public.merchant_orders(id) on delete cascade,
  notification_type text not null check (notification_type in ('order_update','new_order','delivery_update','payment_update','system')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null check (char_length(trim(body)) between 1 and 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists user_notifications_user_created_idx
  on public.user_notifications(user_id, created_at desc);
create index if not exists user_notifications_unread_idx
  on public.user_notifications(user_id, created_at desc) where read_at is null;
alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from anon, public;
grant select on public.user_notifications to authenticated;
grant update(read_at) on public.user_notifications to authenticated;
drop policy if exists user_notifications_select_own on public.user_notifications;
create policy user_notifications_select_own on public.user_notifications
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists user_notifications_mark_own_read on public.user_notifications;
create policy user_notifications_mark_own_read on public.user_notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function private.notify_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order record;
  v_title text;
  v_body text;
  v_notification_type text := 'order_update';
begin
  select mo.id, mo.order_code, mo.household_id, mo.retailer_id, h.user_id
    into v_order
  from public.merchant_orders mo
  join public.households h on h.id = mo.household_id
  where mo.id = new.order_id;

  if v_order.id is null then
    return new;
  end if;

  case new.to_status
    when 'awaiting_payment' then
      v_title := 'Order created';
      v_body := 'Your order ' || v_order.order_code || ' is waiting for payment confirmation.';
      v_notification_type := 'payment_update';
    when 'submitted' then
      v_title := 'Order sent to merchant';
      v_body := 'Your order ' || v_order.order_code || ' has been submitted to the merchant.';
    when 'accepted' then
      v_title := 'Order accepted';
      v_body := 'The merchant accepted order ' || v_order.order_code || ' and will prepare it.';
    when 'preparing' then
      v_title := 'Order being prepared';
      v_body := 'The merchant is preparing order ' || v_order.order_code || '.';
    when 'ready_for_dispatch' then
      v_title := 'Order ready';
      v_body := 'Order ' || v_order.order_code || ' is ready for collection or dispatch.';
    when 'out_for_delivery' then
      v_title := 'Order on the way';
      v_body := 'Order ' || v_order.order_code || ' has been handed to the delivery driver.';
      v_notification_type := 'delivery_update';
    when 'delivered' then
      v_title := 'Order delivered';
      v_body := 'Order ' || v_order.order_code || ' has been marked delivered. Please confirm receipt when it arrives.';
      v_notification_type := 'delivery_update';
    when 'declined' then
      v_title := 'Order declined';
      v_body := 'The merchant could not accept order ' || v_order.order_code || '. Check the order for details.';
    else
      v_title := 'Order status updated';
      v_body := 'There is an update to order ' || v_order.order_code || '.';
  end case;

  if v_order.user_id is not null then
    insert into public.user_notifications(user_id, retailer_id, order_id, notification_type, title, body)
    values (v_order.user_id, v_order.retailer_id, v_order.id, v_notification_type, v_title, v_body);
  end if;

  if new.to_status = 'awaiting_payment' then
    insert into public.user_notifications(user_id, retailer_id, order_id, notification_type, title, body)
    select rm.user_id, v_order.retailer_id, v_order.id, 'new_order',
      'New order awaiting payment',
      'Order ' || v_order.order_code || ' has been created and is awaiting shopper payment.'
    from public.retailer_memberships rm
    where rm.retailer_id = v_order.retailer_id
      and rm.status = 'active'
      and rm.role in ('owner','admin','manager','order_manager');
  end if;

  return new;
end;
$function$;

revoke all on function private.notify_order_status_change() from public, anon, authenticated;
drop trigger if exists merchant_order_status_notify on public.merchant_order_status_events;
create trigger merchant_order_status_notify
after insert on public.merchant_order_status_events
for each row execute function private.notify_order_status_change();
