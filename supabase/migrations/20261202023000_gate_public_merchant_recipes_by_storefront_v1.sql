drop policy if exists recipes_public_or_owner_read on public.recipes;
create policy recipes_public_or_owner_read
on public.recipes for select to anon, authenticated
using (
  (
    status = 'published'
    and (
      retailer_id is null
      or exists (
        select 1
        from public.retailers retailer
        join public.merchant_storefronts storefront
          on storefront.retailer_id = retailer.id
        where retailer.id = recipes.retailer_id
          and retailer.status = 'active'
          and storefront.is_published = true
      )
    )
  )
  or created_by = (select auth.uid())
  or (
    retailer_id is not null
    and private.has_retailer_role(retailer_id,null::text[])
  )
);

comment on policy recipes_public_or_owner_read on public.recipes is
  'Public recipes are visible only when published; merchant recipes additionally require an active retailer and a published storefront. Creators and authorised merchant team members retain private access to their own drafts.';
