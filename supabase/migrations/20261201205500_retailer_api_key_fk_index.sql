-- Cover the created_by foreign key used by merchant API key ownership.
create index if not exists retailer_api_keys_created_by_idx
  on public.retailer_api_keys(created_by);
