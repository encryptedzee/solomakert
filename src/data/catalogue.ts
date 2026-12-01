export type Product = {
  id: number
  name: string
  detail: string
  price: number
  unit: string
  category: string
  image: string
  badge?: string
  searchTerms?: string[]
}

// Demonstration catalogue only. Retailer-supplied products, identifiers and prices
// will replace these fixtures through the catalogue data layer.
export const products: Product[] = [
  { id: 1, name: 'Fresh avocados', detail: 'Ripe · locally sourced', price: 2500, unit: 'each', category: 'Fresh produce', image: '/products/avocados.svg', badge: 'Popular', searchTerms: ['parachichi'] },
  { id: 2, name: 'Farm eggs', detail: 'Tray of 6 · Grade A', price: 4200, unit: '6 pack', category: 'Dairy & eggs', image: '/products/eggs.svg', searchTerms: ['mayai'] },
  { id: 3, name: 'Whole milk', detail: 'Fresh dairy · 1 litre', price: 3200, unit: '1 litre', category: 'Dairy & eggs', image: '/products/milk.svg', searchTerms: ['maziwa'] },
  { id: 4, name: 'Sweet bananas', detail: 'Naturally sweet · Bunch', price: 1800, unit: 'bunch', category: 'Fresh produce', image: '/products/bananas.svg', badge: 'Good value', searchTerms: ['ndizi'] },
  { id: 5, name: 'Rolled oats', detail: 'Whole grain · 500g', price: 6500, unit: '500g', category: 'Pantry', image: '/products/oats.svg' },
  { id: 6, name: 'Red tomatoes', detail: 'Fresh · 1kg pack', price: 2800, unit: '1kg', category: 'Fresh produce', image: '/products/tomatoes.svg', searchTerms: ['nyanya'] },
  { id: 7, name: 'Long grain rice', detail: 'Everyday staple · 1kg', price: 3800, unit: '1kg', category: 'Pantry', image: '/products/rice.svg', searchTerms: ['mchele'] },
  { id: 8, name: 'Baby spinach', detail: 'Washed greens · 200g', price: 2400, unit: '200g', category: 'Fresh produce', image: '/products/spinach.svg' },
]
