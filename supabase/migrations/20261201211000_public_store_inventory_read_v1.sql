-- Secure inventory visibility for published shopper listings and merchant teams.
alter table public.retailer_memberships
  drop constraint if exists retailer_memberships_role_check;
alter table public.retailer_memberships
  add constraint retailer_memberships_role_check
  check (role = any (array[
    'owner','admin','manager','catalog_manager','inventory_manager','analyst',
    'integration_manager','order_manager','delivery_manager','driver','support_agent','staff'
  ]::text[]));

drop policy if exists inventory_snapshots_select_published_or_team on public.inventory_snapshots;
create policy inventory_snapshots_select_published_or_team
on public.inventory_snapshots for select to anon, authenticated
using (
  private.has_retailer_role(retailer_id,null::text[])
  or exists (
    select 1
    from public.stores s
    join public.retailers r on r.id=s.retailer_id
    join public.retailer_products rp on rp.id=inventory_snapshots.retailer_product_id and rp.retailer_id=s.retailer_id
    where s.id=inventory_snapshots.store_id
      and s.retailer_id=inventory_snapshots.retailer_id
      and r.status='active'
      and s.status='active'
      and rp.is_active=true
      and rp.is_published=true
  )
);

drop policy if exists inventory_snapshots_insert_catalogue_team on public.inventory_snapshots;
create policy inventory_snapshots_insert_catalogue_team
on public.inventory_snapshots for insert to authenticated
with check (
  private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager','inventory_manager'])
);
drop policy if exists inventory_snapshots_update_catalogue_team on public.inventory_snapshots;
create policy inventory_snapshots_update_catalogue_team
on public.inventory_snapshots for update to authenticated
using (
  private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager','inventory_manager'])
)
with check (
  private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager','inventory_manager'])
);
drop policy if exists inventory_snapshots_delete_catalogue_team on public.inventory_snapshots;
create policy inventory_snapshots_delete_catalogue_team
on public.inventory_snapshots for delete to authenticated
using (
  private.has_retailer_role(retailer_id,array['owner','admin','manager','catalog_manager','inventory_manager'])
);

revoke all on public.inventory_snapshots from anon,authenticated;
grant select on public.inventory_snapshots to anon,authenticated;
grant insert,update,delete on public.inventory_snapshots to authenticated;

create index if not exists inventory_snapshots_store_product_time_idx
  on public.inventory_snapshots(store_id,retailer_product_id,observed_at desc);

do 'begin
  if exists (select 1 from pg_publication where pubname = ''supabase_realtime'') then
    begin alter publication supabase_realtime add table public.inventory_snapshots; exception when duplicate_object then null; end;
  end if;
end;';
