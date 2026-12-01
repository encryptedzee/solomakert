-- Merchant owners/managers may edit their storefront profile, but cannot self-publish it.
alter table public.merchant_storefronts enable row level security;

drop policy if exists merchant_storefronts_team_update on public.merchant_storefronts;
create policy merchant_storefronts_team_update
on public.merchant_storefronts for update to authenticated
using (
  private.has_retailer_role(retailer_id,array['owner','admin','manager'])
)
with check (
  private.has_retailer_role(retailer_id,array['owner','admin','manager'])
);

create or replace function private.prevent_merchant_storefront_self_publish()
returns trigger
language plpgsql
set search_path = ''
as 'begin
  if new.is_published is distinct from old.is_published
     and current_user not in (''service_role'',''postgres'') then
    raise exception ''Storefront publication requires Solo Basket verification.''
      using errcode = ''42501'';
  end if;
  return new;
end;';

drop trigger if exists merchant_storefront_publication_guard on public.merchant_storefronts;
create trigger merchant_storefront_publication_guard
before update of is_published on public.merchant_storefronts
for each row execute function private.prevent_merchant_storefront_self_publish();
