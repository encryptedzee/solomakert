export type ProductOption = {
  id: string
  name: string
  priceDelta: number
  isAvailable: boolean
  sortOrder: number
}

export type ProductOptionGroup = {
  id: string
  name: string
  selectionType: 'single' | 'multiple'
  minimumSelected: number
  maximumSelected: number
  isRequired: boolean
  sortOrder: number
  options: ProductOption[]
}

export type Product = {
  /** Stable browser key: demo:<fixture> or retailer:<retailer_products.id>. */
  id: string
  name: string
  detail: string
  price: number
  unit: string
  category: string
  image: string
  badge?: string
  searchTerms?: string[]
  productId?: string
  retailerProductId?: string
  retailerId?: string
  storeId?: string
  currencyCode?: string
  priceSource: 'sample' | 'retailer'
  listingType?: string
  optionGroups?: ProductOptionGroup[]
  unitPriceLabel?: string
  availability?: 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown'
  quantityAvailable?: number | null
  inventoryObservedAt?: string | null

}

// Demonstration catalogue only. Retailer-supplied product identifiers and prices
// replace these fixtures when an active store publishes an authorised catalogue.
export const products: Product[] = [
  { id: 'demo:9', name: 'Fresh Tomatoes', detail: '(1kg)', price: 2500, unit: '1kg', category: 'Fresh produce', image: '/approved-assets/product-tomatoes.webp', badge: 'Popular', searchTerms: ['nyanya', 'tomato'], priceSource: 'sample' },
  { id: 'demo:10', name: 'Bananas', detail: '(1kg)', price: 2000, unit: '1kg', category: 'Fresh produce', image: '/approved-assets/product-bananas.webp', searchTerms: ['ndizi', 'banana'], priceSource: 'sample' },
  { id: 'demo:11', name: 'Whole Milk', detail: '(1 Litre)', price: 3500, unit: '1 litre', category: 'Dairy & eggs', image: '/approved-assets/product-milk.webp', searchTerms: ['maziwa', 'milk'], priceSource: 'sample' },
  { id: 'demo:12', name: 'White Bread', detail: '(400g)', price: 1800, unit: '400g', category: 'Bakery', image: '/approved-assets/product-bread.webp', searchTerms: ['mkate', 'bread'], priceSource: 'sample' },
  { id: 'demo:1', name: 'Fresh avocados', detail: 'Ripe · locally sourced', price: 2500, unit: 'each', category: 'Fresh produce', image: '/products/avocados.svg', badge: 'Popular', searchTerms: ['parachichi'], priceSource: 'sample' },
  { id: 'demo:2', name: 'Farm eggs', detail: 'Tray of 6 · Grade A', price: 4200, unit: '6 pack', category: 'Dairy & eggs', image: '/products/eggs.svg', searchTerms: ['mayai'], priceSource: 'sample' },
  { id: 'demo:3', name: 'Whole milk', detail: 'Fresh dairy · 1 litre', price: 3200, unit: '1 litre', category: 'Dairy & eggs', image: '/products/milk.svg', searchTerms: ['maziwa'], priceSource: 'sample' },
  { id: 'demo:4', name: 'Sweet bananas', detail: 'Naturally sweet · Bunch', price: 1800, unit: 'bunch', category: 'Fresh produce', image: '/products/bananas.svg', badge: 'Good value', searchTerms: ['ndizi'], priceSource: 'sample' },
  { id: 'demo:5', name: 'Rolled oats', detail: 'Whole grain · 500g', price: 6500, unit: '500g', category: 'Pantry', image: '/products/oats.svg', priceSource: 'sample' },
  { id: 'demo:6', name: 'Red tomatoes', detail: 'Fresh · 1kg pack', price: 2800, unit: '1kg', category: 'Fresh produce', image: '/products/tomatoes.svg', searchTerms: ['nyanya'], priceSource: 'sample' },
  { id: 'demo:7', name: 'Long grain rice', detail: 'Everyday staple · 1kg', price: 3800, unit: '1kg', category: 'Pantry', image: '/products/rice.svg', searchTerms: ['mchele'], priceSource: 'sample' },
  { id: 'demo:8', name: 'Baby spinach', detail: 'Washed greens · 200g', price: 2400, unit: '200g', category: 'Fresh produce', image: '/products/spinach.svg', priceSource: 'sample' },
]
