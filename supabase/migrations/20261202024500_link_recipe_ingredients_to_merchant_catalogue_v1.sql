create or replace function public.create_merchant_recipe_with_ingredients(
  p_retailer_id uuid,
  p_recipe jsonb,
  p_ingredients jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_recipe_id uuid;
  v_servings integer;
  v_title text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a menu item or recipe.';
  end if;

  if not private.has_retailer_role(p_retailer_id, array['owner','admin','manager']::text[]) then
    raise exception 'You do not have permission to manage recipes for this business.';
  end if;

  if jsonb_typeof(p_recipe) <> 'object' or jsonb_typeof(p_ingredients) <> 'array' then
    raise exception 'Recipe details or ingredient list is invalid.';
  end if;

  v_title := nullif(btrim(p_recipe->>'title'), '');
  v_servings := nullif(p_recipe->>'default_servings', '')::integer;

  if v_title is null or length(v_title) > 180 then
    raise exception 'Enter a recipe or menu title of up to 180 characters.';
  end if;

  if v_servings is null or v_servings < 1 or v_servings > 100 then
    raise exception 'Serving count must be between 1 and 100.';
  end if;

  if jsonb_typeof(coalesce(p_recipe->'instructions', '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_recipe->'image_urls', '[]'::jsonb)) <> 'array' then
    raise exception 'Instructions and image URLs must be lists.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_ingredients) as ingredient(
      ingredient_name text,
      quantity numeric,
      unit text,
      sort_order integer,
      product_id uuid
    )
    where nullif(btrim(ingredient_name), '') is null
       or quantity is null
       or quantity <= 0
       or nullif(btrim(unit), '') is null
  ) then
    raise exception 'Each ingredient needs a name, positive quantity and unit.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_ingredients) as ingredient(product_id uuid)
    where ingredient.product_id is not null
      and not exists (
        select 1
        from public.retailer_products rp
        where rp.product_id = ingredient.product_id
          and rp.retailer_id = p_retailer_id
          and rp.is_active = true
      )
  ) then
    raise exception 'A linked ingredient must reference an active catalogue product belonging to this business.';
  end if;

  insert into public.recipes (
    retailer_id, created_by, title, description, meal_type,
    default_servings, instructions, image_urls, status
  )
  values (
    p_retailer_id,
    auth.uid(),
    v_title,
    nullif(btrim(p_recipe->>'description'), ''),
    coalesce(nullif(p_recipe->>'meal_type', ''), 'other'),
    v_servings,
    coalesce(p_recipe->'instructions', '[]'::jsonb),
    coalesce(p_recipe->'image_urls', '[]'::jsonb),
    'draft'
  )
  returning id into v_recipe_id;

  insert into public.recipe_ingredients (
    recipe_id, ingredient_name, quantity, unit, sort_order, product_id
  )
  select
    v_recipe_id,
    btrim(ingredient.ingredient_name),
    ingredient.quantity,
    btrim(ingredient.unit),
    coalesce(ingredient.sort_order, 0),
    ingredient.product_id
  from jsonb_to_recordset(p_ingredients) as ingredient(
    ingredient_name text,
    quantity numeric,
    unit text,
    sort_order integer,
    product_id uuid
  );

  return v_recipe_id;
end;
$$;
