import { supabase } from '../lib/supabase'
import type { Product, ProductOptionGroup } from './catalogue'

type LiveRow = {
  id: string
  retailer_id: string
  product_id: string
  display_name: string | null
  pack_quantity: number
  pack_unit: string
  listing_type: string
  retailer_product_option_groups?: Array<{
    id: string
    name: string
    selection_type: string
    minimum_selected: number
    maximum_selected: number
    is_required: boolean
    sort_order: number
    retailer_product_options?: Array<{
      id: string
      name: string
      price_delta: number
      is_available: boolean
      sort_order: number
    }> | null
  }> | null
  metadata: Record<string, unknown>
  product_catalog: {
    id: string
    name: string
    brand: string | null
    description: string | null
    base_unit: string | null
    category_id: string | null
    product_categories: { name: string } | null
  }
  retailers: { name: string; status: string }
  store_prices: Array<{
    id: string
    store_id: string
    unit_price: number
    currency_code: string
    valid_from: string
    valid_until: string | null
    stores: { id: string; name: string; status: string; delivery_enabled: boolean; pickup_enabled: boolean; default_delivery_fee: number | null; minimum_order_amount: number | null; city: string | null; address_line: string | null; latitude: number | null; longitude: number | null }
  }>
}

export type ShopperStore = { id: string; name: string; retailerId: string; retailerName: string; vertical: string; deliveryEnabled: boolean; pickupEnabled: boolean; defaultDeliveryFee: number | null; minimumOrderAmount: number | null; city: string | null; address: string | null; latitude: number | null; longitude: number | null }

export type ShopperCatalogueResult = {
  products: Product[]
  productsByStore: Record<string, Product[]>
  stores: ShopperStore[]
  source: 'retailer' | 'sample'
  message: string | null
}

function safeImage(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

function categoryImage(category: string): string {
  const value = category.toLowerCase()
  if (value.includes('dairy') || value.includes('egg')) return '/products/milk.svg'
  if (value.includes('fruit')) return '/products/avocados.svg'
  if (value.includes('vegetable') || value.includes('produce')) return '/products/tomatoes.svg'
  if (value.includes('grain') || value.includes('pantry')) return '/products/rice.svg'
  return '/products/fallback.svg'
}

export async function loadShopperCatalogue(selectedStoreId?: string | null): Promise<ShopperCatalogueResult | null> {
  if (!supabase) return null

  const { data, error } = await supabase
    .from('retailer_products')
    .select('id, retailer_id, product_id, display_name, pack_quantity, pack_unit, listing_type, metadata, retailer_product_option_groups(id,name,selection_type,minimum_selected,maximum_selected,is_required,sort_order,retailer_product_options(id,name,price_delta,is_available,sort_order)), product_catalog!inner(id, name, brand, description, base_unit, category_id, product_categories(name)), retailers!inner(name, status), store_prices!inner(id, store_id, unit_price, currency_code, valid_from, valid_until, stores!inner(id, name, status, delivery_enabled, pickup_enabled, default_delivery_fee, minimum_order_amount, city, address_line, latitude, longitude))')
    .eq('is_active', true)
    .eq('is_published', true)
    .eq('product_catalog.is_active', true)
    .eq('retailers.status', 'active')
    .eq('store_prices.stores.status', 'active')

  if (error) throw error

  const retailerIds = Array.from(new Set(((data ?? []) as unknown as LiveRow[]).map(row => row.retailer_id)))
  const { data: storefrontRows, error: storefrontError } = retailerIds.length
    ? await supabase.from('merchant_storefronts').select('retailer_id,primary_vertical').in('retailer_id', retailerIds).eq('is_published', true)
    : { data: [], error: null }
  if (storefrontError) throw storefrontError
  const verticalByRetailerId = new Map((storefrontRows ?? []).map(row => [row.retailer_id, row.primary_vertical]))

  const now = Date.now()
  const stores = new Map<string, ShopperStore>()
  const productsByStore = new Map<string, Product>()

  // Keep a selected active store discoverable even when it has no priced
  // products yet. This prevents the selector from silently switching stores
  // and lets the shopper see a truthful empty-catalogue state.
  if (selectedStoreId) {
    const { data: selectedStore, error: selectedStoreError } = await supabase
      .from('stores')
      .select('*')
      .eq('id', selectedStoreId)
      .eq('status', 'active')
      .maybeSingle()
    if (selectedStoreError) throw selectedStoreError
    if (selectedStore) {
      const [{ data: retailer, error: retailerError }, { data: storefront, error: storefrontError }] = await Promise.all([
        supabase.from('retailers').select('name').eq('id', selectedStore.retailer_id).eq('status', 'active').maybeSingle(),
        supabase.from('merchant_storefronts').select('primary_vertical').eq('retailer_id', selectedStore.retailer_id).eq('is_published', true).maybeSingle(),
      ])
      if (retailerError) throw retailerError
      if (storefrontError) throw storefrontError
      if (retailer && storefront) {
        stores.set(selectedStore.id, {
          id: selectedStore.id,
          name: selectedStore.name,
          retailerId: selectedStore.retailer_id,
          retailerName: retailer.name,
          vertical: storefront.primary_vertical,
          deliveryEnabled: selectedStore.delivery_enabled,
          pickupEnabled: selectedStore.pickup_enabled,
          defaultDeliveryFee: selectedStore.default_delivery_fee,
          minimumOrderAmount: selectedStore.minimum_order_amount,
          city: selectedStore.city,
          address: selectedStore.address_line,
          latitude: selectedStore.latitude,
          longitude: selectedStore.longitude,
        })
      }
    }
  }

  for (const unknownRow of (data ?? []) as unknown as LiveRow[]) {
    if (!unknownRow.product_catalog || !unknownRow.retailers) continue
    const activePrices = (unknownRow.store_prices ?? [])
      .filter(price => price.stores?.status === 'active'
        && new Date(price.valid_from).getTime() <= now
        && (!price.valid_until || new Date(price.valid_until).getTime() > now))
      .sort((a, b) => new Date(b.valid_from).getTime() - new Date(a.valid_from).getTime())

    for (const price of activePrices) {
      const store = price.stores
      if (!store?.id) continue
      stores.set(store.id, {
        id: store.id,
        name: store.name,
        retailerId: unknownRow.retailer_id,
        retailerName: unknownRow.retailers.name,
        vertical: verticalByRetailerId.get(unknownRow.retailer_id) ?? 'general',
        deliveryEnabled: store.delivery_enabled,
        pickupEnabled: store.pickup_enabled,
        defaultDeliveryFee: store.default_delivery_fee,
        minimumOrderAmount: store.minimum_order_amount,
        city: store.city,
        address: store.address_line,
        latitude: store.latitude,
        longitude: store.longitude,
      })
      const id = `retailer:${unknownRow.id}`
      const category = unknownRow.product_catalog.product_categories?.name ?? 'Groceries'
      const metadataImage = safeImage(unknownRow.metadata?.image_url)
      const pack = Number(unknownRow.pack_quantity)
      const packUnit = unknownRow.pack_unit.trim().toLowerCase()
      const packLabel = `${Number.isInteger(pack) ? pack : pack.toFixed(2)} ${unknownRow.pack_unit}`
      const unitPriceLabel = packUnit === 'g' || packUnit === 'kg'
        ? `${(Number(price.unit_price) / (packUnit === 'g' ? pack / 1000 : pack)).toLocaleString('en-TZ', { maximumFractionDigits: 0 })} ${price.currency_code} / kg`
        : packUnit === 'ml' || packUnit === 'l'
          ? `${(Number(price.unit_price) / (packUnit === 'ml' ? pack / 1000 : pack)).toLocaleString('en-TZ', { maximumFractionDigits: 0 })} ${price.currency_code} / litre`
          : undefined
      const product: Product = {
        id,
        productId: unknownRow.product_id,
        retailerProductId: unknownRow.id,
        retailerId: unknownRow.retailer_id,
        storeId: store.id,
        currencyCode: price.currency_code,
        name: unknownRow.display_name?.trim() || unknownRow.product_catalog.name,
        detail: [unknownRow.product_catalog.brand, packLabel, unknownRow.product_catalog.description]
          .filter(Boolean).join(' · '),
        price: Number(price.unit_price),
        unit: packLabel,
        category,
        image: metadataImage ?? categoryImage(category),
        searchTerms: [unknownRow.product_catalog.name, unknownRow.product_catalog.brand ?? ''].filter(Boolean),
        priceSource: 'retailer',
        listingType: unknownRow.listing_type,
        optionGroups: (unknownRow.retailer_product_option_groups ?? [])
          .map(group => ({
            id: group.id,
            name: group.name,
            selectionType: group.selection_type === 'multiple' ? 'multiple' as const : 'single' as const,
            minimumSelected: group.minimum_selected,
            maximumSelected: group.maximum_selected,
            isRequired: group.is_required,
            sortOrder: group.sort_order,
            options: (group.retailer_product_options ?? [])
              .map(option => ({
                id: option.id,
                name: option.name,
                priceDelta: Number(option.price_delta),
                isAvailable: option.is_available,
                sortOrder: option.sort_order,
              }))
              .sort((a,b) => a.sortOrder-b.sortOrder),
          }))
          .sort((a,b) => a.sortOrder-b.sortOrder) as ProductOptionGroup[],
        unitPriceLabel,
      }
      // A product may have price rows at multiple stores. This map is scoped
      // to the first active store for now; the store selector chooses its own view.
      const key = `${store.id}|${id}`
      productsByStore.set(key, product)
    }
  }

  const storeList = Array.from(stores.values()).sort((a, b) =>
    `${a.retailerName} ${a.name}`.localeCompare(`${b.retailerName} ${b.name}`),
  )
  if (!storeList.length) {
    return { products: [], productsByStore: {}, stores: [], source: 'sample', message: 'No active retailer catalogue is published yet. Showing clearly labelled sample products.' }
  }

  const liveProductRows = Array.from(productsByStore.values())
  const retailerProductIds = Array.from(new Set(liveProductRows.flatMap(product => product.retailerProductId ? [product.retailerProductId] : [])))
  const storeIds = Array.from(new Set(liveProductRows.flatMap(product => product.storeId ? [product.storeId] : [])))
  const latestInventory = new Map<string, { availability: 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown'; quantity_available: number | null; observed_at: string }>()
  if (retailerProductIds.length && storeIds.length) {
    const { data: inventoryRows, error: inventoryError } = await supabase
      .from('inventory_snapshots')
      .select('retailer_product_id,store_id,availability,quantity_available,observed_at')
      .in('retailer_product_id', retailerProductIds)
      .in('store_id', storeIds)
      .order('observed_at', { ascending: false })
    if (inventoryError) throw inventoryError
    for (const row of inventoryRows ?? []) {
      const key = row.store_id + ':' + row.retailer_product_id
      if (!latestInventory.has(key)) {
        const status = ['in_stock','low_stock','out_of_stock','unknown'].includes(row.availability)
          ? row.availability as 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown'
          : 'unknown'
        latestInventory.set(key, {
          availability: status,
          quantity_available: row.quantity_available === null ? null : Number(row.quantity_available),
          observed_at: row.observed_at,
        })
      }
    }
  }
  for (const product of liveProductRows) {
    const key = (product.storeId ?? '') + ':' + (product.retailerProductId ?? '')
    const snapshot = latestInventory.get(key)
    const observedMs = snapshot ? new Date(snapshot.observed_at).getTime() : 0
    const isFresh = Number.isFinite(observedMs) && observedMs > 0 && Date.now() - observedMs <= 24 * 60 * 60 * 1000
    product.availability = isFresh ? snapshot!.availability : 'unknown'
    product.quantityAvailable = isFresh ? snapshot!.quantity_available : null
    product.inventoryObservedAt = snapshot?.observed_at ?? null
  }

  const productGroups: Record<string, Product[]> = {}
  for (const product of productsByStore.values()) {
    const storeId = product.storeId ?? ''
    productGroups[storeId] = [...(productGroups[storeId] ?? []), product]
  }
  for (const storeId of Object.keys(productGroups)) {
    productGroups[storeId].sort((a, b) => a.name.localeCompare(b.name))
  }

  const firstStore = storeList.find(store => store.id === selectedStoreId) ?? storeList[0]
  const liveProducts = productGroups[firstStore.id] ?? []

  return {
    products: liveProducts,
    productsByStore: productGroups,
    stores: storeList,
    source: liveProducts.length ? 'retailer' : 'sample',
    message: liveProducts.length ? null : 'This store has no currently priced products. Sample products are shown instead.',
  }
}
