-- Cover frequently joined foreign keys used by subscription and notification policies.
create index if not exists merchant_subscriptions_plan_id_idx
  on public.merchant_subscriptions(plan_id)
  where plan_id is not null;

create index if not exists user_notifications_order_id_idx
  on public.user_notifications(order_id)
  where order_id is not null;

create index if not exists user_notifications_retailer_id_idx
  on public.user_notifications(retailer_id)
  where retailer_id is not null;
