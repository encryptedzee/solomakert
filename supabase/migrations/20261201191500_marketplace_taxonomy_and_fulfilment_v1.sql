-- Shared marketplace taxonomy and per-location fulfilment settings.
alter table public.stores
  add column if not exists delivery_enabled boolean not null default false,
  add column if not exists pickup_enabled boolean not null default true,
  add column if not exists default_delivery_fee numeric(14,2),
  add column if not exists minimum_order_amount numeric(14,2),
  add column if not exists delivery_notes text;

alter table public.stores
  drop constraint if exists stores_default_delivery_fee_check;
alter table public.stores
  add constraint stores_default_delivery_fee_check
  check (default_delivery_fee is null or default_delivery_fee >= 0);

alter table public.stores
  drop constraint if exists stores_minimum_order_amount_check;
alter table public.stores
  add constraint stores_minimum_order_amount_check
  check (minimum_order_amount is null or minimum_order_amount >= 0);

with roots as (
  insert into public.product_categories(name,slug,parent_id,sort_order,vertical_code,description,icon_key)
  values
    ('Groceries','groceries',null,10,'grocery','Food, household shopping and everyday essentials','shopping-basket'),
    ('Restaurants & Meals','restaurants-meals',null,20,'restaurant','Restaurant menus, prepared meals and food experiences','utensils'),
    ('Fashion & Clothing','fashion-clothing',null,30,'fashion','Clothing, shoes, bags and personal style','shirt'),
    ('Electronics','electronics',null,40,'electronics','Phones, computers and consumer electronics','smartphone'),
    ('Beauty & Personal Care','beauty-personal-care',null,50,'beauty','Skincare, haircare, cosmetics and personal care','sparkles'),
    ('Home & Living','home-living',null,60,'home_living','Home furniture, kitchen and lifestyle products','house'),
    ('Services','services',null,70,'services','Bookable and local services','briefcase'),
    ('Other Products','other-products',null,80,'general','Products that do not fit another category yet','package')
  on conflict (slug) do update set
    vertical_code = excluded.vertical_code,
    description = excluded.description,
    icon_key = excluded.icon_key
  returning id,slug
)
insert into public.product_categories(name,slug,parent_id,sort_order,vertical_code,description,icon_key)
select child.name,child.slug,roots.id,child.sort_order,child.vertical_code,child.description,child.icon_key
from (values
  ('Fresh Produce','fresh-produce','groceries',10,'grocery','Fruit, vegetables and fresh produce','carrot'),
  ('Dairy & Eggs','dairy-eggs','groceries',20,'grocery','Milk, cheese, eggs and dairy products','milk'),
  ('Meat & Seafood','meat-seafood','groceries',30,'grocery','Meat, poultry and seafood','fish'),
  ('Bakery','bakery','groceries',40,'grocery','Bread, pastries and baked goods','croissant'),
  ('Pantry Essentials','pantry-essentials','groceries',50,'grocery','Rice, grains, spices and pantry goods','wheat'),
  ('Beverages','beverages','groceries',60,'grocery','Water, juice, tea and other drinks','coffee'),
  ('Household Essentials','household-essentials','groceries',70,'grocery','Cleaning and everyday home supplies','spray-can'),
  ('Ready-made Meals','ready-made-meals','restaurants-meals',10,'restaurant','Prepared meals available to order','utensils'),
  ('Breakfast','restaurant-breakfast','restaurants-meals',20,'restaurant','Breakfast menus and dishes','sunrise'),
  ('Lunch','restaurant-lunch','restaurants-meals',30,'restaurant','Lunch menus and dishes','sun'),
  ('Dinner','restaurant-dinner','restaurants-meals',40,'restaurant','Dinner menus and dishes','moon'),
  ('Snacks & Desserts','snacks-desserts','restaurants-meals',50,'restaurant','Snacks, desserts and treats','cake'),
  ('Drinks & Beverages','restaurant-drinks','restaurants-meals',60,'restaurant','Restaurant drinks and beverages','glass-water'),
  ('Women''s Clothing','womens-clothing','fashion-clothing',10,'fashion','Women''s clothing and outfits','shirt'),
  ('Men''s Clothing','mens-clothing','fashion-clothing',20,'fashion','Men''s clothing and outfits','shirt'),
  ('Kids'' Clothing','kids-clothing','fashion-clothing',30,'fashion','Children''s clothing','baby'),
  ('Shoes','shoes','fashion-clothing',40,'fashion','Shoes and footwear','footprints'),
  ('Bags & Accessories','bags-accessories','fashion-clothing',50,'fashion','Bags, watches and accessories','briefcase'),
  ('Phones & Accessories','phones-accessories','electronics',10,'electronics','Mobile phones and accessories','smartphone'),
  ('Computers','computers','electronics',20,'electronics','Laptops and computer equipment','laptop'),
  ('Home Electronics','home-electronics','electronics',30,'electronics','Home entertainment and appliances','tv'),
  ('Skincare','skincare','beauty-personal-care',10,'beauty','Skincare and beauty routines','droplet'),
  ('Haircare','haircare','beauty-personal-care',20,'beauty','Hair products and haircare tools','scissors'),
  ('Cosmetics','cosmetics','beauty-personal-care',30,'beauty','Makeup and cosmetics','palette'),
  ('Kitchen','kitchen','home-living',10,'home_living','Kitchen tools and equipment','chef-hat'),
  ('Furniture','furniture','home-living',20,'home_living','Furniture and home furnishings','armchair'),
  ('Home Decor','home-decor','home-living',30,'home_living','Decor and home styling','lamp'),
  ('Professional Services','professional-services','services',10,'services','Professional and business services','briefcase'),
  ('Home Services','home-services','services',20,'services','Home maintenance and local services','house')
) as child(name,slug,parent_slug,sort_order,vertical_code,description,icon_key)
join roots on roots.slug = child.parent_slug
on conflict (slug) do update set
  parent_id = excluded.parent_id,
  vertical_code = excluded.vertical_code,
  description = excluded.description,
  icon_key = excluded.icon_key;
