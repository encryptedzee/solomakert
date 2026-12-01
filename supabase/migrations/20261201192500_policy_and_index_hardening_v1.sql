-- Tighten merchant option/recipe policies and cover recent foreign-key findings.

drop policy if exists recipe_ingredients_owner_write on public.recipe_ingredients;
create policy recipe_ingredients_owner_insert
on public.recipe_ingredients for insert to authenticated
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,array['owner','admin','manager']))
      )
  )
);
create policy recipe_ingredients_owner_update
on public.recipe_ingredients for update to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,array['owner','admin','manager']))
      )
  )
)
with check (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,array['owner','admin','manager']))
      )
  )
);
create policy recipe_ingredients_owner_delete
on public.recipe_ingredients for delete to authenticated
using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_ingredients.recipe_id
      and (
        r.created_by = (select auth.uid())
        or (r.retailer_id is not null and private.has_retailer_role(r.retailer_id,array['owner','admin','manager']))
      )
  )
);

drop policy if exists retailer_product_option_groups_team_write on public.retailer_product_option_groups;
create policy retailer_product_option_groups_team_insert
on public.retailer_product_option_groups for insert to authenticated
with check (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']));
create policy retailer_product_option_groups_team_update
on public.retailer_product_option_groups for update to authenticated
using (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']))
with check (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']));
create policy retailer_product_option_groups_team_delete
on public.retailer_product_option_groups for delete to authenticated
using (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']));

drop policy if exists retailer_product_options_team_write on public.retailer_product_options;
create policy retailer_product_options_team_insert
on public.retailer_product_options for insert to authenticated
with check (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']));
create policy retailer_product_options_team_update
on public.retailer_product_options for update to authenticated
using (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']))
with check (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']));
create policy retailer_product_options_team_delete
on public.retailer_product_options for delete to authenticated
using (private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager']));

drop policy if exists platform_payment_webhook_events_deny_client on public.platform_payment_webhook_events;
create policy platform_payment_webhook_events_deny_client
on public.platform_payment_webhook_events for all to anon, authenticated
using (false)
with check (false);

create index if not exists checkout_sessions_household_created_idx
  on public.checkout_sessions(household_id,created_at desc);
create index if not exists platform_payment_webhook_events_payment_intent_idx
  on public.platform_payment_webhook_events(payment_intent_id)
  where payment_intent_id is not null;
create index if not exists retailer_product_option_groups_retailer_idx
  on public.retailer_product_option_groups(retailer_id);
create index if not exists retailer_product_options_retailer_idx
  on public.retailer_product_options(retailer_id);
