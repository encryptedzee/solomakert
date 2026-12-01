create or replace function private.notify_delivery_assignment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order record;
  v_driver_name text;
begin
  if old.assigned_driver_user_id is not distinct from new.assigned_driver_user_id then
    return new;
  end if;

  select mo.id, mo.order_code, mo.household_id, mo.retailer_id, h.user_id
    into v_order
  from public.merchant_orders mo
  join public.households h on h.id = mo.household_id
  where mo.id = new.order_id;

  if v_order.id is null then
    return new;
  end if;

  if old.assigned_driver_user_id is not null then
    insert into public.user_notifications (
      user_id, retailer_id, order_id, notification_type, title, body
    )
    values (
      old.assigned_driver_user_id,
      v_order.retailer_id,
      v_order.id,
      'delivery_update',
      'Delivery reassigned',
      'Delivery for order ' || v_order.order_code || ' has been reassigned and is no longer in your queue.'
    );
  end if;

  if new.assigned_driver_user_id is not null then
    v_driver_name := coalesce(nullif(trim(new.assigned_driver_name), ''), 'your assigned driver');

    insert into public.user_notifications (
      user_id, retailer_id, order_id, notification_type, title, body
    )
    values (
      new.assigned_driver_user_id,
      v_order.retailer_id,
      v_order.id,
      'delivery_update',
      'New delivery assignment',
      'You have been assigned delivery for order ' || v_order.order_code || '.'
    );
  end if;

  if v_order.user_id is not null then
    if new.assigned_driver_user_id is null then
      insert into public.user_notifications (
        user_id, retailer_id, order_id, notification_type, title, body
      )
      values (
        v_order.user_id,
        v_order.retailer_id,
        v_order.id,
        'delivery_update',
        'Driver assignment updated',
        'The driver assignment for order ' || v_order.order_code || ' has changed. The merchant will update your delivery details.'
      );
    else
      insert into public.user_notifications (
        user_id, retailer_id, order_id, notification_type, title, body
      )
      values (
        v_order.user_id,
        v_order.retailer_id,
        v_order.id,
        'delivery_update',
        case when old.assigned_driver_user_id is null then 'Driver assigned' else 'Delivery driver updated' end,
        'Your delivery for order ' || v_order.order_code || ' is assigned to ' || coalesce(nullif(trim(new.assigned_driver_name), ''), 'a driver') || '. Follow the delivery updates in Solo Basket.'
      );
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists delivery_assignment_notify on public.delivery_jobs;
create trigger delivery_assignment_notify
after update of assigned_driver_user_id
on public.delivery_jobs
for each row
execute function private.notify_delivery_assignment_change();

revoke all on function private.notify_delivery_assignment_change() from public, anon, authenticated;
