import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import './MerchantPortal.css'
import {
  Activity, ArrowLeft, ArrowRight, BarChart3, Boxes,
  Building2, Check, ChevronDown, CircleDollarSign, Clock3, CreditCard,
  ExternalLink, FileSpreadsheet, Globe2, HeartHandshake, LayoutDashboard,
  Link2, LogOut, MapPin, Package, Plus, RefreshCw, Settings,
  ShieldCheck, ShoppingBag, Store, Truck, Utensils, Users, Wallet, X,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Database, Json } from '../lib/database.types'

type Retailer = Database['public']['Tables']['retailers']['Row']
type StoreRow = Database['public']['Tables']['stores']['Row']
type ProductRow = Database['public']['Tables']['retailer_products']['Row']
type CatalogRow = Database['public']['Tables']['product_catalog']['Row']
type OrderRow = Database['public']['Tables']['merchant_orders']['Row']
type OrderItemRow = Database['public']['Tables']['merchant_order_items']['Row']
type DeliveryRow = Database['public']['Tables']['delivery_jobs']['Row']
type IntegrationRow = Database['public']['Tables']['retailer_integrations']['Row']
type StorefrontRow = Database['public']['Tables']['merchant_storefronts']['Row']
type MemberRow = Database['public']['Tables']['retailer_memberships']['Row']
type MerchantRole = MemberRow['role']
type SubscriptionPlanRow = Database['public']['Tables']['merchant_subscription_plans']['Row']
type SubscriptionInvoiceRow = Database['public']['Tables']['merchant_subscription_invoices']['Row']
type SettlementDestinationRow = Database['public']['Tables']['merchant_payment_destinations']['Row']

type MerchantAccount = { retailer: Retailer; role: MerchantRole }
type PortalTab = 'overview' | 'orders' | 'storefront' | 'catalogue' | 'stores' | 'recipes' | 'delivery' | 'integrations' | 'intelligence' | 'team' | 'billing' | 'settings' | 'driver'
type ProductWithCatalog = ProductRow & { catalog: CatalogRow | null; currentPrice: number | null }
type OrderWithRelations = OrderRow & { items: OrderItemRow[]; delivery: DeliveryRow | null }

const merchantTypes = [
  { value: 'grocery', merchantType: 'supermarket', title: 'Groceries & supermarkets', detail: 'Food, fresh produce and household essentials', icon: ShoppingBag },
  { value: 'restaurant', merchantType: 'restaurant', title: 'Restaurants & meals', detail: 'Ready-made meals, menus and delivery', icon: Utensils },
  { value: 'fashion', merchantType: 'retail_store', title: 'Fashion & clothing', detail: 'Clothing, shoes, accessories and bags', icon: Package },
  { value: 'electronics', merchantType: 'retail_store', title: 'Electronics', detail: 'Phones, computers and electronic goods', icon: Package },
  { value: 'beauty', merchantType: 'retail_store', title: 'Beauty & personal care', detail: 'Skincare, haircare and cosmetics', icon: HeartHandshake },
  { value: 'home_living', merchantType: 'retail_store', title: 'Home & living', detail: 'Furniture, kitchen and home products', icon: Building2 },
  { value: 'services', merchantType: 'other', title: 'Services', detail: 'Local and professional services', icon: Building2 },
  { value: 'general', merchantType: 'other', title: 'Other business', detail: 'Other products or business categories', icon: Store },
] as const

const nav: { id: PortalTab; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'orders', label: 'Orders', icon: ShoppingBag, group: 'WORKSPACE' },
  { id: 'storefront', label: 'My storefront', icon: Store, group: 'SELLING' },
  { id: 'catalogue', label: 'Products & catalogue', icon: Boxes, group: 'SELLING' },
  { id: 'stores', label: 'Locations', icon: MapPin, group: 'SELLING' },
  { id: 'recipes', label: 'Recipes & menu', icon: Utensils, group: 'SELLING' },
  { id: 'delivery', label: 'Delivery operations', icon: Truck, group: 'OPERATIONS' },
  { id: 'integrations', label: 'Connections', icon: Link2, group: 'OPERATIONS' },
  { id: 'intelligence', label: 'Intelligence', icon: BarChart3, group: 'GROWTH' },
  { id: 'team', label: 'Team & access', icon: Users, group: 'GROWTH' },
  { id: 'billing', label: 'Subscription', icon: CreditCard, group: 'ACCOUNT' },
  { id: 'settings', label: 'Business settings', icon: Settings, group: 'ACCOUNT' },
]

const formatMoney = (amount: number | null | undefined, currency = 'TZS') =>
  new Intl.NumberFormat('en-TZ', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(amount || 0))
const toSlug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
const selectedOptionNames = (snapshot: Json): string[] => {
  if (!Array.isArray(snapshot)) return []
  return snapshot.flatMap(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
    return typeof entry.name === 'string' ? [entry.name] : []
  })
}
const listingCategory = (attributes: Json): string => {
  if (typeof attributes !== 'object' || attributes === null || Array.isArray(attributes)) return ''
  const value = attributes.category_label
  return typeof value === 'string' ? value : ''
}
const shortId = (value: string) => value.length > 13 ? value.slice(0, 8) + '…' + value.slice(-4) : value

function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'green' | 'amber' | 'red' | 'blue' }) {
  return <span className={'merchant-badge ' + tone}>{children}</span>
}

function EmptyState({ icon: Icon, title, detail, action }: { icon: typeof Package; title: string; detail: string; action?: React.ReactNode }) {
  return <div className="merchant-empty"><span><Icon size={25}/></span><b>{title}</b><p>{detail}</p>{action}</div>
}

function CsvImport({ retailerId, storeId, onImported }: { retailerId: string; storeId: string; onImported: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  function parseCsv(source: string): string[][] {
    const rows: string[][] = []
    let row: string[] = []
    let cell = ''
    let quoted = false
    for (let i = 0; i < source.length; i += 1) {
      const char = source[i]
      if (char === '"' && quoted && source[i + 1] === '"') { cell += '"'; i += 1 }
      else if (char === '"') quoted = !quoted
      else if (char === ',' && !quoted) { row.push(cell.trim()); cell = '' }
      else if ((char === '\n' || char === '\r') && !quoted) {
        if (char === '\r' && source[i + 1] === '\n') i += 1
        row.push(cell.trim()); cell = ''
        if (row.some(value => value.length)) rows.push(row)
        row = []
      } else cell += char
    }
    row.push(cell.trim())
    if (row.some(value => value.length)) rows.push(row)
    return rows
  }

  async function importFile(file: File) {
    if (!supabase) return
    setBusy(true)
    setMessage('')
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Please use a CSV file smaller than 5 MB.')
      const rows = parseCsv(await file.text())
      if (rows.length < 2) throw new Error('The CSV needs a header row and at least one product.')
      const headers = rows[0].map(value => value.toLowerCase().replace(/\s+/g, '_'))
      const required = ['product_name', 'sku', 'price']
      const missing = required.filter(field => !headers.includes(field))
      if (missing.length) throw new Error('Missing required columns: ' + missing.join(', '))
      const records = rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])))
      const { data: categoryRows, error: categoryError } = await supabase.from('product_categories').select('id,name,vertical_code').eq('is_active', true)
      if (categoryError) throw categoryError
      const { data: job, error: jobError } = await supabase.from('catalog_import_jobs').insert({
        retailer_id: retailerId,
        store_id: storeId,
        source_type: 'csv',
        status: 'queued',
        file_name: file.name,
        total_rows: records.length,
        created_by: (await supabase.auth.getUser()).data.user?.id ?? null,
      }).select('id').single()
      if (jobError) throw jobError
      let processed = 0
      const failures: string[] = []
      for (let index = 0; index < records.length; index += 1) {
        const item = records[index]
        const name = String(item.product_name ?? '').trim()
        const sku = String(item.sku ?? '').trim()
        const price = Number(item.price)
        const packQuantity = Number(item.pack_quantity || 1)
        const unit = String(item.unit || 'each').trim()
        if (!name || !sku || !Number.isFinite(price) || price < 0 || !Number.isFinite(packQuantity) || packQuantity <= 0) {
          failures.push('Row ' + (index + 2) + ': invalid name, SKU, price or pack quantity.')
          continue
        }
        const categoryName = String(item.category || 'General').trim()
        const matchedCategory = (categoryRows ?? []).find(category => category.name.toLowerCase() === categoryName.toLowerCase())
        const { data: catalog, error: catalogError } = await supabase.from('product_catalog').insert({
          name,
          category_id: matchedCategory?.id ?? null,
          brand: String(item.brand || '').trim() || null,
          description: String(item.description || '').trim() || null,
          base_unit: unit,
          is_active: true,
        }).select('id').single()
        if (catalogError || !catalog) { failures.push('Row ' + (index + 2) + ': ' + (catalogError?.message ?? 'catalogue insert failed')); continue }
        const listingType = String(item.listing_type || 'product')
        const validListing = ['product','prepared_meal','grocery','fashion_item','digital_item','service','other'].includes(listingType) ? listingType : 'product'
        const { data: listing, error: listingError } = await supabase.from('retailer_products').insert({
          retailer_id: retailerId,
          product_id: catalog.id,
          retailer_sku: sku,
          display_name: name,
          pack_quantity: packQuantity,
          pack_unit: unit,
          is_published: false,
          is_active: true,
          listing_type: validListing,
          attributes: { category_label: String(item.category || 'General'), source: 'merchant_csv' } as NonNullable<Json>,
          image_urls: (item.image_url ? [String(item.image_url)] : []) as NonNullable<Json>,
          metadata: { image_url: String(item.image_url || ''), category_label: categoryName, vertical_code: matchedCategory?.vertical_code ?? 'general' } as NonNullable<Json>,
        }).select('id').single()
        if (listingError || !listing) { failures.push('Row ' + (index + 2) + ': ' + (listingError?.message ?? 'listing insert failed')); continue }
        const { error: priceError } = await supabase.from('store_prices').insert({
          retailer_id: retailerId,
          store_id: storeId,
          retailer_product_id: listing.id,
          currency_code: 'TZS',
          unit_price: price,
          source: 'csv_import',
        })
        if (priceError) { failures.push('Row ' + (index + 2) + ': ' + priceError.message); continue }
        processed += 1
      }
      await supabase.from('catalog_import_jobs').update({
        status: failures.length ? 'completed_with_errors' : 'completed',
        processed_rows: processed,
        failed_rows: failures.length,
        error_summary: failures.slice(0, 8).join('\n') || null,
        finished_at: new Date().toISOString(),
      }).eq('id', job.id)
      setMessage(processed + ' product(s) imported. ' + failures.length + ' row(s) need attention.')
      onImported()
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return <div className="merchant-import">
    <div><FileSpreadsheet size={21}/><span><b>Import a product catalogue</b><small>CSV · Maximum 5 MB · Products start unpublished until reviewed</small></span></div>
    <input ref={fileInput} type="file" accept=".csv,text/csv" onChange={event => { const file = event.target.files?.[0]; if (file) void importFile(file) }} />
    <button disabled={busy || !storeId} onClick={() => fileInput.current?.click()}>{busy ? 'Importing…' : 'Choose CSV file'} <ArrowRight size={15}/></button>
    {message && <p role="status">{message}</p>}
    <details><summary>CSV format and sample</summary><code>product_name,sku,price,pack_quantity,unit,category,listing_type,image_url</code><small>Example: Long grain rice,RICE-1KG,3500,1,kg,Grocery,grocery,https://…</small></details>
  </div>
}

export default function MerchantPortal({ onExit }: { onExit: () => void }) {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  const [accounts, setAccounts] = useState<MerchantAccount[]>([])
  const [selectedRetailerId, setSelectedRetailerId] = useState<string | null>(null)
  const selectedAccount = accounts.find(item => item.retailer.id === selectedRetailerId) ?? accounts[0] ?? null
  const retailer = selectedAccount?.retailer ?? null
  const role = selectedAccount?.role ?? null

  const [tab, setTab] = useState<PortalTab>(window.location.pathname === '/driver' ? 'driver' : 'overview')
  const [dataLoading, setDataLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState('')
  const [stores, setStores] = useState<StoreRow[]>([])
  const [products, setProducts] = useState<ProductWithCatalog[]>([])
  const [orders, setOrders] = useState<OrderWithRelations[]>([])
  const [integrations, setIntegrations] = useState<IntegrationRow[]>([])
  const [storefront,setStorefront] = useState<StorefrontRow|null>(null)
  const [apiKeys,setApiKeys] = useState<Array<{id:string;key_prefix:string;label:string;scopes:string[];created_at:string;last_used_at:string|null;expires_at:string|null;revoked_at:string|null}>>([])
  const [apiKeyLabel,setApiKeyLabel] = useState('Primary POS connection')
  const [issuedApiKey,setIssuedApiKey] = useState('')
  const [apiKeyBusy,setApiKeyBusy] = useState(false)
  const [members, setMembers] = useState<MemberRow[]>([])
  const [subscription, setSubscription] = useState<Database['public']['Tables']['merchant_subscriptions']['Row'] | null>(null)
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlanRow[]>([])
  const [subscriptionInvoices, setSubscriptionInvoices] = useState<SubscriptionInvoiceRow[]>([])
  const [settlementDestinations, setSettlementDestinations] = useState<SettlementDestinationRow[]>([])
  const [intelligence, setIntelligence] = useState<Database['public']['Functions']['get_merchant_intelligence']['Returns']>([])
  const [drivers, setDrivers] = useState<MemberRow[]>([])
  const [selectedStoreId, setSelectedStoreId] = useState('')

  const [businessName, setBusinessName] = useState('')
  const [businessCategory, setBusinessCategory] = useState('grocery')
  const [businessPhone, setBusinessPhone] = useState('')
  const [businessEmail, setBusinessEmail] = useState('')
  const [businessCity, setBusinessCity] = useState('Dar es Salaam')
  const [businessAddress, setBusinessAddress] = useState('')
  const [storefrontTagline,setStorefrontTagline] = useState('')
  const [storefrontAbout,setStorefrontAbout] = useState('')
  const [storefrontLogoUrl,setStorefrontLogoUrl] = useState('')
  const [storefrontCoverUrl,setStorefrontCoverUrl] = useState('')
  const [storefrontWebsiteUrl,setStorefrontWebsiteUrl] = useState('')
  const [storefrontPublicPhone,setStorefrontPublicPhone] = useState('')
  const [storefrontPublicEmail,setStorefrontPublicEmail] = useState('')
  const [storefrontBusy,setStorefrontBusy] = useState(false)

  const [onboardingBusy, setOnboardingBusy] = useState(false)

  const [productName, setProductName] = useState('')
  const [productSku, setProductSku] = useState('')
  const [productPrice, setProductPrice] = useState('')
  const [productUnit, setProductUnit] = useState('each')
  const [productPack, setProductPack] = useState('1')
  const [productBrand, setProductBrand] = useState('')
  const [productCategory, setProductCategory] = useState('General')
  const [productListingType, setProductListingType] = useState('product')
  const [productImage, setProductImage] = useState('')
  const [productOptionGroupsText, setProductOptionGroupsText] = useState('')
  const [productBusy, setProductBusy] = useState(false)

  const [storeName, setStoreName] = useState('')
  const [storeAddress, setStoreAddress] = useState('')
  const [storeCity, setStoreCity] = useState('Dar es Salaam')
  const [storeBusy, setStoreBusy] = useState(false)
  const [fulfilmentStoreId, setFulfilmentStoreId] = useState<string | null>(null)
  const [fulfilmentDeliveryEnabled, setFulfilmentDeliveryEnabled] = useState(false)
  const [fulfilmentPickupEnabled, setFulfilmentPickupEnabled] = useState(true)
  const [fulfilmentDeliveryFee, setFulfilmentDeliveryFee] = useState('')
  const [fulfilmentMinimumOrder, setFulfilmentMinimumOrder] = useState('')
  const [fulfilmentNotes, setFulfilmentNotes] = useState('')
  const [fulfilmentBusy, setFulfilmentBusy] = useState(false)

  const [recipeName, setRecipeName] = useState('')
  const [recipeDescription, setRecipeDescription] = useState('')
  const [recipeType, setRecipeType] = useState('main')
  const [recipeIngredientsText, setRecipeIngredientsText] = useState('')
  const [recipeInstructionsText, setRecipeInstructionsText] = useState('')
  const [recipeServings, setRecipeServings] = useState('2')
  const [recipeImageUrl, setRecipeImageUrl] = useState('')
  const [recipeBusy, setRecipeBusy] = useState(false)
  const [recipes, setRecipes] = useState<Database['public']['Tables']['recipes']['Row'][]>([])

  const [deliveryAssignOrder, setDeliveryAssignOrder] = useState<string | null>(null)
  const [driverUserId, setDriverUserId] = useState('')
  const [driverName, setDriverName] = useState('')
  const [driverPhone, setDriverPhone] = useState('')
  const [driverEta, setDriverEta] = useState('30')
  const [trackingJobId, setTrackingJobId] = useState<string | null>(null)
  const locationWatch = useRef<number | null>(null)

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const client = supabase
    if (!session || !client) { setAccounts([]); setSelectedRetailerId(null); return }
    let cancelled = false
    const loadAccounts = async () => {
      const { data: memberships, error } = await client
        .from('retailer_memberships')
        .select('retailer_id, role, status')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
      if (error) { if (!cancelled) setMessage(error.message); return }
      const ids = (memberships ?? []).map(item => item.retailer_id)
      if (!ids.length) { if (!cancelled) { setAccounts([]); setSelectedRetailerId(null) }; return }
      const { data: businesses, error: businessError } = await client.from('retailers').select('*').in('id', ids)
      if (businessError) { if (!cancelled) setMessage(businessError.message); return }
      if (cancelled) return
      const mapped = (businesses ?? []).flatMap(business => {
        const membership = memberships?.find(item => item.retailer_id === business.id)
        return membership ? [{ retailer: business, role: membership.role }] : []
      })
      setAccounts(mapped)
      setSelectedRetailerId(old => mapped.some(item => item.retailer.id === old) ? old : mapped[0]?.retailer.id ?? null)
    }
    void loadAccounts()
    return () => { cancelled = true }
  }, [session?.user.id])

  const loadData = useCallback(async (quiet = false) => {
    if (!supabase || !retailer) return
    if (quiet) setRefreshing(true); else setDataLoading(true)
    setMessage('')
    try {
      const settlementPromise = role === 'owner' || role === 'admin'
        ? supabase.from('merchant_payment_destinations').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as SettlementDestinationRow[], error: null })
      const [storeResult, productResult, orderResult, integrationResult, memberResult, subscriptionResult, storefrontResult, planResult, invoiceResult, settlementResult] = await Promise.all([
        supabase.from('stores').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: true }),
        supabase.from('retailer_products').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: false }),
        supabase.from('merchant_orders').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: false }).limit(100),
        supabase.from('retailer_integrations').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: false }),
        supabase.from('retailer_memberships').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: true }),
        supabase.from('merchant_subscriptions').select('*').eq('retailer_id', retailer.id).maybeSingle(),
        supabase.from('merchant_storefronts').select('*').eq('retailer_id', retailer.id).maybeSingle(),
        supabase.from('merchant_subscription_plans').select('*').eq('status', 'active').order('sort_order', { ascending: true }),
        supabase.from('merchant_subscription_invoices').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: false }).limit(10),
        settlementPromise,
      ])
      for (const result of [storeResult, productResult, orderResult, integrationResult, memberResult, subscriptionResult, planResult, invoiceResult, settlementResult]) if (result.error) throw result.error
      const storeRows = storeResult.data ?? []
      const productRows = productResult.data ?? []
      const catalogIds = Array.from(new Set(productRows.map(item => item.product_id)))
      const [catalogResult, pricesResult, itemResult, deliveryResult] = await Promise.all([
        catalogIds.length ? supabase.from('product_catalog').select('*').in('id', catalogIds) : Promise.resolve({ data: [], error: null }),
        storeRows.length ? supabase.from('store_prices').select('*').eq('retailer_id', retailer.id).order('valid_from', { ascending: false }) : Promise.resolve({ data: [], error: null }),
        (orderResult.data ?? []).length ? supabase.from('merchant_order_items').select('*').in('order_id', (orderResult.data ?? []).map(item => item.id)) : Promise.resolve({ data: [], error: null }),
        (orderResult.data ?? []).length ? supabase.from('delivery_jobs').select('*').in('order_id', (orderResult.data ?? []).map(item => item.id)) : Promise.resolve({ data: [], error: null }),
      ])
      if (catalogResult.error) throw catalogResult.error
      if (pricesResult.error) throw pricesResult.error
      if (itemResult.error) throw itemResult.error
      if (deliveryResult.error) throw deliveryResult.error
      const catalogMap = new Map((catalogResult.data ?? []).map(item => [item.id, item]))
      const latestPrices = new Map<string, number>()
      const now = Date.now()
      for (const price of pricesResult.data ?? []) {
        if (!latestPrices.has(price.retailer_product_id) && new Date(price.valid_from).getTime() <= now && (!price.valid_until || new Date(price.valid_until).getTime() > now)) {
          latestPrices.set(price.retailer_product_id, Number(price.unit_price))
        }
      }
      const productsWithCatalog = productRows.map(item => ({
        ...item,
        catalog: catalogMap.get(item.product_id) ?? null,
        currentPrice: latestPrices.get(item.id) ?? null,
      }))
      const itemsByOrder = new Map<string, OrderItemRow[]>()
      for (const item of itemResult.data ?? []) itemsByOrder.set(item.order_id, [...(itemsByOrder.get(item.order_id) ?? []), item])
      const deliveriesByOrder = new Map<string, DeliveryRow>()
      for (const item of deliveryResult.data ?? []) deliveriesByOrder.set(item.order_id, item)
      const orderRows = (orderResult.data ?? []).map(item => ({
        ...item,
        items: itemsByOrder.get(item.id) ?? [],
        delivery: deliveriesByOrder.get(item.id) ?? null,
      }))
      setStores(storeRows)
      setSelectedStoreId(old => storeRows.some(item => item.id === old) ? old : storeRows[0]?.id ?? '')
      setProducts(productsWithCatalog)
      setOrders(orderRows)
      setIntegrations(integrationResult.data ?? [])
      setMembers(memberResult.data ?? [])
      setDrivers((memberResult.data ?? []).filter(item => item.role === 'driver' && item.status === 'active'))
      setSubscription(subscriptionResult.data)
      setSubscriptionPlans(planResult.data ?? [])
      setSubscriptionInvoices(invoiceResult.data ?? [])
      setSettlementDestinations(settlementResult.data ?? [])
      setStorefront(storefrontResult.data)
      if (retailer.status === 'active') {
        const from = new Date(Date.now() - 30 * 86400000).toISOString()
        const to = new Date().toISOString()
        const { data: insights, error: insightError } = await supabase.rpc('get_merchant_intelligence', {
          p_retailer_id: retailer.id, p_from: from, p_to: to,
        })
        if (!insightError) setIntelligence(insights ?? [])
      } else setIntelligence([])
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setDataLoading(false)
      setRefreshing(false)
    }
  }, [retailer?.id, retailer?.status, role])

  useEffect(() => { if (retailer) void loadData() }, [retailer?.id, loadData])

  useEffect(() => {
    const client = supabase
    if (!client || !retailer) return
    const channel = client.channel('merchant-portal-' + retailer.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'merchant_orders', filter: 'retailer_id=eq.' + retailer.id }, () => { void loadData(true) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_jobs', filter: 'retailer_id=eq.' + retailer.id }, () => { void loadData(true) })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [retailer?.id, loadData])

  useEffect(() => () => {
    if (locationWatch.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatch.current)
  }, [])

  useEffect(() => {
    if (tab === 'driver' || !trackingJobId) return
    if (locationWatch.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatch.current)
    locationWatch.current = null
    setTrackingJobId(null)
    setMessage('Location sharing stopped because you left the driver workspace.')
  }, [tab, trackingJobId])

  const currentStore = stores.find(item => item.id === selectedStoreId) ?? stores[0] ?? null
  const pendingOrders = orders.filter(item => ['submitted', 'accepted', 'preparing', 'ready_for_dispatch'].includes(item.status))
  const openDeliveries = orders.filter(item => item.delivery && !['delivered', 'cancelled', 'failed'].includes(item.delivery.status))
  const publishedProducts = products.filter(item => item.is_published && item.is_active)
  const totalOrderValue = orders.filter(item => item.payment_status === 'paid').reduce((sum, item) => sum + Number(item.total_amount ?? item.subtotal), 0)
  const groupedNav = useMemo(() => Array.from(new Set(nav.map(item => item.group))).map(group => ({ group, items: nav.filter(item => item.group === group) })), [])

  async function signIn(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setAuthBusy(true); setAuthMessage('')
    try {
      if (authMode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password })
        if (error) throw error
        setAuthMessage('Account created. Check your email if verification is required, then sign in here.')
        setAuthMode('signin')
      }
    } catch (error) { setAuthMessage(errorMessage(error)) }
    finally { setAuthBusy(false) }
  }

  async function createBusiness(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase || !session) return
    setOnboardingBusy(true); setMessage('')
    try {
      const slug = toSlug(businessName) + '-' + Math.random().toString(36).slice(2, 6)
      const { data: created, error: retailerError } = await supabase.from('retailers').insert({
        name: businessName.trim(),
        slug,
        merchant_type: merchantTypes.find(type => type.value === businessCategory)?.merchantType ?? 'other',
        created_by: session.user.id,
        status: 'pending',
        public_phone: businessPhone.trim() || null,
        public_email: businessEmail.trim() || session.user.email || null,
      }).select('*').single()
      if (retailerError || !created) throw retailerError ?? new Error('Could not create your merchant account.')
      const { error: membershipError } = await supabase.from('retailer_memberships').insert({
        retailer_id: created.id,
        user_id: session.user.id,
        role: 'owner',
        status: 'active',
      })
      if (membershipError) throw membershipError
      const { error: storefrontError } = await supabase.from('merchant_storefronts').insert({
        retailer_id: created.id,
        slug,
        display_name: businessName.trim(),
        primary_vertical: businessCategory,
        public_phone: businessPhone.trim() || null,
        public_email: businessEmail.trim() || session.user.email || null,
        is_published: false,
      })
      if (storefrontError) throw storefrontError
      const { error: storeError } = await supabase.from('stores').insert({
        retailer_id: created.id,
        name: businessName.trim() + ' · Main location',
        store_code: 'MAIN',
        status: 'draft',
        country_code: 'TZ',
        currency_code: 'TZS',
        city: businessCity.trim(),
        address_line: businessAddress.trim() || null,
      })
      if (storeError) throw storeError
      setAccounts(old => [...old, { retailer: created, role: 'owner' }])
      setSelectedRetailerId(created.id)
      setTab('overview')
      setMessage('Your business workspace is ready. Your storefront remains private until the business is verified and activated.')
    } catch (error) { setMessage(errorMessage(error)) }
    finally { setOnboardingBusy(false) }
  }

  async function addProduct(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase || !retailer || !currentStore) return
    setProductBusy(true); setMessage('')
    try {
      const price = Number(productPrice)
      const pack = Number(productPack)
      if (!productName.trim() || !productSku.trim() || !Number.isFinite(price) || price < 0 || !Number.isFinite(pack) || pack <= 0) {
        throw new Error('Enter a product name, SKU, valid price and pack quantity.')
      }
      const { data: categoryRows, error: categoryError } = await supabase.from('product_categories').select('id,name,vertical_code').eq('is_active', true)
      if (categoryError) throw categoryError
      const matchedCategory = (categoryRows ?? []).find(item => item.name.toLowerCase() === productCategory.trim().toLowerCase())
      const { data: catalog, error: catalogError } = await supabase.from('product_catalog').insert({
        name: productName.trim(),
        category_id: matchedCategory?.id ?? null,
        brand: productBrand.trim() || null,
        base_unit: productUnit,
        is_active: true,
      }).select('id').single()
      if (catalogError || !catalog) throw catalogError ?? new Error('Catalogue record was not created.')
      const { data: listing, error: listingError } = await supabase.from('retailer_products').insert({
        retailer_id: retailer.id,
        product_id: catalog.id,
        retailer_sku: productSku.trim(),
        display_name: productName.trim(),
        pack_quantity: pack,
        pack_unit: productUnit,
        is_published: false,
        is_active: true,
        listing_type: productListingType,
        attributes: { category_label: productCategory, vertical_code: matchedCategory?.vertical_code ?? 'general' } as NonNullable<Json>,
        image_urls: (productImage.trim() ? [productImage.trim()] : []) as NonNullable<Json>,
        metadata: { image_url: productImage.trim(), category_label: productCategory, vertical_code: matchedCategory?.vertical_code ?? 'general' } as NonNullable<Json>,
      }).select('id').single()
      if (listingError || !listing) throw listingError ?? new Error('Merchant listing was not created.')
      const { error: priceError } = await supabase.from('store_prices').insert({
        retailer_id: retailer.id,
        store_id: currentStore.id,
        retailer_product_id: listing.id,
        unit_price: price,
        currency_code: 'TZS',
        source: 'manual',
      })
      if (priceError) throw priceError
      const optionGroups = productOptionGroupsText.split('\n').map(line => {
        const [rawName,type,valuesText] = line.split('|').map(value => value.trim())
        const isRequired = Boolean(rawName?.endsWith('!'))
        const name = (rawName ?? '').replace(/!$/, '').trim()
        const values = (valuesText ?? '').split(',').map(value => {
          const entry = value.trim()
          if (!entry) return null
          const separator = entry.lastIndexOf(':')
          if (separator < 0) return { name: entry, priceDelta: 0 }
          const optionName = entry.slice(0, separator).trim()
          const rawPrice = entry.slice(separator + 1).trim().replace(/^(TZS|TSh)\s*/i, '').replaceAll(',', '')
          const priceDelta = Number(rawPrice)
          if (!optionName || !Number.isFinite(priceDelta) || priceDelta < 0) {
            throw new Error('Use option name:extra price, for example Large:2500. Prices must be zero or more TZS.')
          }
          return { name: optionName, priceDelta }
        }).filter((value): value is { name: string; priceDelta: number } => value !== null)
        return { name, isRequired, selectionType: type === 'multiple' ? 'multiple' as const : 'single' as const, values }
      }).filter(group => group.name || group.values.length)
      for (const group of optionGroups) {
        if (!group.name || !group.values.length) throw new Error('Each option line must use: group name[!] | single or multiple | option name[:extra TZS], option 2.')
        const { data: createdGroup, error: groupError } = await supabase.from('retailer_product_option_groups').insert({
          retailer_id: retailer.id,
          retailer_product_id: listing.id,
          name: group.name,
          selection_type: group.selectionType,
          minimum_selected: group.isRequired ? 1 : 0,
          maximum_selected: group.selectionType === 'multiple' ? group.values.length : 1,
          is_required: group.isRequired,
        }).select('id').single()
        if (groupError || !createdGroup) throw groupError ?? new Error('A product option group could not be saved.')
        const { error: optionError } = await supabase.from('retailer_product_options').insert(group.values.map((option,index) => ({
          option_group_id: createdGroup.id,
          retailer_id: retailer.id,
          name: option.name,
          price_delta: option.priceDelta,
          sort_order: index,
        })))
        if (optionError) throw optionError
      }
      setProductName(''); setProductSku(''); setProductPrice(''); setProductBrand(''); setProductImage(''); setProductOptionGroupsText('')
      setMessage(optionGroups.length ? 'Product and its options saved as a draft.' : 'Product saved as a draft. Review it and publish after your business is activated.')
      await loadData(true)
    } catch (error) { setMessage(errorMessage(error)) }
    finally { setProductBusy(false) }
  }

  async function publishProduct(product: ProductWithCatalog) {
    if (!supabase || !retailer) return
    const { error } = await supabase.from('retailer_products').update({ is_published: !product.is_published }).eq('id', product.id).eq('retailer_id', retailer.id)
    if (error) setMessage(error.message)
    else { setMessage(product.is_published ? 'Listing unpublished.' : retailer.status === 'active' ? 'Listing published to your storefront.' : 'Saved. The listing will appear after business activation.'); await loadData(true) }
  }

  async function addStore(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase || !retailer) return
    setStoreBusy(true); setMessage('')
    try {
      const { error } = await supabase.from('stores').insert({
        retailer_id: retailer.id, name: storeName.trim(), address_line: storeAddress.trim() || null,
        city: storeCity.trim(), country_code: 'TZ', currency_code: 'TZS', status: 'draft',
      })
      if (error) throw error
      setStoreName(''); setStoreAddress('')
      setMessage('Location added as a draft. Confirm its details before activation.')
      await loadData(true)
    } catch (error) { setMessage(errorMessage(error)) }
    finally { setStoreBusy(false) }
  }

  function editStoreFulfilment(store: StoreRow) {
    setFulfilmentStoreId(store.id)
    setFulfilmentDeliveryEnabled(store.delivery_enabled)
    setFulfilmentPickupEnabled(store.pickup_enabled)
    setFulfilmentDeliveryFee(store.default_delivery_fee === null ? '' : String(store.default_delivery_fee))
    setFulfilmentMinimumOrder(store.minimum_order_amount === null ? '' : String(store.minimum_order_amount))
    setFulfilmentNotes(store.delivery_notes ?? '')
  }

  async function saveStoreFulfilment(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase || !retailer || !fulfilmentStoreId) return
    const deliveryFee = fulfilmentDeliveryFee.trim() === '' ? null : Number(fulfilmentDeliveryFee)
    const minimumOrder = fulfilmentMinimumOrder.trim() === '' ? null : Number(fulfilmentMinimumOrder)
    if (fulfilmentDeliveryEnabled && (deliveryFee === null || !Number.isFinite(deliveryFee) || deliveryFee < 0)) {
      setMessage('Enter a valid delivery fee before enabling delivery.')
      return
    }
    if (minimumOrder !== null && (!Number.isFinite(minimumOrder) || minimumOrder < 0)) {
      setMessage('Enter a valid minimum order amount.')
      return
    }
    if (!fulfilmentDeliveryEnabled && !fulfilmentPickupEnabled) {
      setMessage('Enable at least one fulfilment option for this location.')
      return
    }
    setFulfilmentBusy(true)
    setMessage('')
    try {
      const { error } = await supabase.from('stores').update({
        delivery_enabled: fulfilmentDeliveryEnabled,
        pickup_enabled: fulfilmentPickupEnabled,
        default_delivery_fee: fulfilmentDeliveryEnabled ? deliveryFee : null,
        minimum_order_amount: minimumOrder,
        delivery_notes: fulfilmentNotes.trim() || null,
      }).eq('id', fulfilmentStoreId).eq('retailer_id', retailer.id)
      if (error) throw error
      setMessage('Fulfilment settings saved. Delivery checkout will use this configured fee.')
      setFulfilmentStoreId(null)
      await loadData(true)
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setFulfilmentBusy(false)
    }
  }

  async function saveStorefrontProfile(event: React.FormEvent) {
    event.preventDefault()
    const client = supabase
    if (!client || !retailer || !storefront) return
    for (const url of [storefrontLogoUrl,storefrontCoverUrl,storefrontWebsiteUrl]) {
      if (url.trim() && !/^https:\/\//i.test(url.trim())) {
        setMessage('Storefront links and image URLs must use HTTPS.')
        return
      }
    }
    setStorefrontBusy(true)
    setMessage('')
    try {
      const { data, error } = await client.from('merchant_storefronts').update({
        tagline: storefrontTagline.trim() || null,
        about: storefrontAbout.trim() || null,
        logo_url: storefrontLogoUrl.trim() || null,
        cover_image_url: storefrontCoverUrl.trim() || null,
        website_url: storefrontWebsiteUrl.trim() || null,
        public_phone: storefrontPublicPhone.trim() || null,
        public_email: storefrontPublicEmail.trim() || null,
      }).eq('id',storefront.id).eq('retailer_id',retailer.id).select('*').single()
      if (error || !data) throw error ?? new Error('Storefront profile was not saved.')
      const { data: updatedRetailer, error: retailerError } = await client.from('retailers').update({
        description: storefrontAbout.trim() || null,
        website_url: storefrontWebsiteUrl.trim() || null,
        logo_url: storefrontLogoUrl.trim() || null,
        cover_image_url: storefrontCoverUrl.trim() || null,
        public_phone: storefrontPublicPhone.trim() || null,
        public_email: storefrontPublicEmail.trim() || null,
      }).eq('id',retailer.id).select('*').single()
      if (retailerError) throw retailerError
      setStorefront(data)
      if (updatedRetailer) setAccounts(old => old.map(account => account.retailer.id === updatedRetailer.id ? { ...account, retailer: updatedRetailer } : account))
      setMessage('Storefront profile saved. It remains private until Solo Basket verifies and publishes the business.')
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setStorefrontBusy(false)
    }
  }

  async function updateOrder(order: OrderWithRelations, nextStatus: string) {
    if (!supabase) return
    setMessage('')
    const { error } = await supabase.rpc('transition_merchant_order', {
      p_order_id: order.id, p_next_status: nextStatus,
    })
    if (error) setMessage(error.message)
    else { setMessage('Order ' + order.order_code + ' updated.'); await loadData(true) }
  }

  async function assignDriver(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase || !deliveryAssignOrder) return
    const { error } = await supabase.rpc('assign_merchant_delivery_driver', {
      p_order_id: deliveryAssignOrder,
      p_driver_user_id: driverUserId,
      p_driver_name: driverName.trim(),
      p_driver_phone: driverPhone.trim(),
      p_vehicle_label: undefined,
      p_eta_minutes: Number(driverEta) || undefined,
    })
    if (error) setMessage(error.message)
    else { setMessage('Delivery assigned to the selected driver.'); setDeliveryAssignOrder(null); setDriverUserId(''); setDriverName(''); setDriverPhone(''); await loadData(true) }
  }

  async function addRecipe(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase || !retailer || !session) return
    setRecipeBusy(true)
    try {
      const parsedIngredients = recipeIngredientsText.split('\n').filter(line => line.trim().length > 0).map((line,index) => {
        const [name,quantityText,unit,productId] = line.split('|').map(value => value.trim())
        const exactCatalogueMatches = products.filter(item =>
          item.is_active &&
          item.catalog?.name.trim().toLowerCase() === name.toLowerCase()
        )
        const linkedProductIds = Array.from(new Set(exactCatalogueMatches.map(item => item.product_id)))
        const resolvedProductId = productId || (linkedProductIds.length === 1 ? linkedProductIds[0] : undefined)
        return { ingredient_name: name, quantity: Number(quantityText), unit, sort_order: index, ...(resolvedProductId ? { product_id: resolvedProductId } : {}) }
      }).filter(item => item.ingredient_name.length > 0 || Number.isFinite(item.quantity) || Boolean(item.unit))
      const invalidIngredient = parsedIngredients.find(item => !item.ingredient_name || !Number.isFinite(item.quantity) || item.quantity <= 0 || !item.unit)
      if (invalidIngredient) throw new Error('Each ingredient line must use: ingredient name | quantity | unit | optional catalogue product ID.')
      const invalidProductId = parsedIngredients.find(item => 'product_id' in item && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.product_id as string))
      if (invalidProductId) throw new Error('A linked catalogue product ID must be a valid UUID.')
      const servings = Number(recipeServings)
      if (!Number.isInteger(servings) || servings < 1 || servings > 100) throw new Error('Enter a valid serving count.')
      const imageUrls = recipeImageUrl.trim() ? [recipeImageUrl.trim()] : []
      if (imageUrls.length && !/^https:\/\//i.test(imageUrls[0])) throw new Error('Recipe images must use a secure HTTPS image URL.')
      const instructions = recipeInstructionsText.split('\n').map(line => line.trim()).filter(Boolean)
      const recipePayload = {
        title: recipeName.trim(),
        description: recipeDescription.trim() || null,
        meal_type: recipeType,
        default_servings: servings,
        instructions,
        image_urls: imageUrls,
      } as unknown as Json
      const ingredientPayload = parsedIngredients as unknown as Json
      const { error } = await supabase.rpc('create_merchant_recipe_with_ingredients', {
        p_retailer_id: retailer.id,
        p_recipe: recipePayload,
        p_ingredients: ingredientPayload,
      })
      if (error) throw error
      setRecipeName(''); setRecipeDescription(''); setRecipeIngredientsText(''); setRecipeInstructionsText(''); setRecipeImageUrl('')
      setRecipeServings('2')
      setMessage('Recipe or menu item saved as a draft with all ingredient details.')
      await loadRecipes()
    } catch (error) { setMessage(errorMessage(error)) }
    finally { setRecipeBusy(false) }
  }

  async function loadRecipes() {
    if (!supabase || !retailer) return
    const { data, error } = await supabase.from('recipes').select('*').eq('retailer_id', retailer.id).order('created_at', { ascending: false })
    if (!error) setRecipes(data ?? [])
    else setMessage(error.message)
  }

  useEffect(() => {
    if (!storefront) return
    setStorefrontTagline(storefront.tagline ?? '')
    setStorefrontAbout(storefront.about ?? '')
    setStorefrontLogoUrl(storefront.logo_url ?? '')
    setStorefrontCoverUrl(storefront.cover_image_url ?? '')
    setStorefrontWebsiteUrl(storefront.website_url ?? '')
    setStorefrontPublicPhone(storefront.public_phone ?? '')
    setStorefrontPublicEmail(storefront.public_email ?? '')
  }, [storefront?.id])
  useEffect(() => { if (tab === 'recipes') void loadRecipes() }, [tab, retailer?.id])
  async function publishRecipe(recipe: Database['public']['Tables']['recipes']['Row']) {
    if (!supabase || !retailer || retailer.status !== 'active') return
    const { error } = await supabase.from('recipes').update({ status: recipe.status === 'published' ? 'draft' : 'published' }).eq('id', recipe.id).eq('retailer_id', retailer.id)
    if (error) setMessage(error.message)
    else {
      setMessage(recipe.status === 'published' ? 'Recipe unpublished.' : 'Recipe published to the shopper marketplace.')
      await loadRecipes()
    }
  }


  const canManageIntegrations = ['owner','admin','integration_manager'].includes(role ?? '')

  const loadApiKeys = useCallback(async () => {
    const client = supabase
    if (!client || !retailer || !canManageIntegrations) return
    const { data, error } = await client.functions.invoke('merchant-connect', {
      body: { action: 'list_api_keys', retailer_id: retailer.id },
    })
    if (error) { setMessage(error.message); return }
    if (data?.error) { setMessage(String(data.error)); return }
    setApiKeys(Array.isArray(data?.keys) ? data.keys : [])
  }, [retailer?.id, role])

  async function createApiKey(event: React.FormEvent) {
    event.preventDefault()
    const client = supabase
    if (!client || !retailer || !canManageIntegrations) return
    setApiKeyBusy(true)
    setMessage('')
    setIssuedApiKey('')
    try {
      const { data, error } = await client.functions.invoke('merchant-connect', {
        body: { action: 'create_api_key', retailer_id: retailer.id, label: apiKeyLabel.trim(), expiry_days: 180 },
      })
      if (error) throw error
      if (data?.error) throw new Error(String(data.error))
      if (typeof data?.api_key !== 'string') throw new Error('The connector did not return an API key.')
      setIssuedApiKey(data.api_key)
      setApiKeyLabel('Primary POS connection')
      await loadApiKeys()
      setMessage('Merchant API key created. Copy it now; it cannot be shown again.')
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setApiKeyBusy(false)
    }
  }

  async function revokeApiKey(keyId: string) {
    const client = supabase
    if (!client || !retailer || !canManageIntegrations) return
    setApiKeyBusy(true)
    try {
      const { data, error } = await client.functions.invoke('merchant-connect', {
        body: { action: 'revoke_api_key', retailer_id: retailer.id, key_id: keyId },
      })
      if (error) throw error
      if (data?.error) throw new Error(String(data.error))
      setMessage('API key revoked. Requests using it will no longer be accepted.')
      await loadApiKeys()
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setApiKeyBusy(false)
    }
  }

  async function copyIssuedApiKey() {
    if (!issuedApiKey) return
    try {
      await navigator.clipboard.writeText(issuedApiKey)
      setMessage('API key copied to clipboard.')
    } catch {
      setMessage('Clipboard access was blocked. Select and copy the key manually.')
    }
  }

  useEffect(() => { if (tab === 'integrations' && canManageIntegrations) void loadApiKeys() }, [tab, retailer?.id, canManageIntegrations, loadApiKeys])

  async function requestIntegration(provider: string) {
    if (!supabase || !retailer) return
    const { error } = await supabase.from('retailer_integrations').insert({
      retailer_id: retailer.id,
      provider,
      status: 'pending',
      configuration: { request_source: 'merchant_portal', connection_requested: true } as NonNullable<Json>,
    })
    if (error) setMessage(error.message)
    else { setMessage('Connection request recorded. Credentials will be exchanged through a secure server-side setup, never in this browser form.'); await loadData(true) }
  }

  async function startLocationTracking(job: DeliveryRow) {
    const client = supabase
    if (!client || !navigator.geolocation) { setMessage('This device does not provide browser location services.'); return }
    if (locationWatch.current !== null) navigator.geolocation.clearWatch(locationWatch.current)
    locationWatch.current = navigator.geolocation.watchPosition(async position => {
      const { error } = await client.rpc('record_merchant_delivery_location', {
        p_delivery_job_id: job.id,
        p_latitude: position.coords.latitude,
        p_longitude: position.coords.longitude,
        p_accuracy_meters: position.coords.accuracy,
        p_heading_degrees: position.coords.heading ?? undefined,
        p_speed_meters_per_second: position.coords.speed ?? undefined,
      })
      if (error) {
        setMessage(error.message)
        if (locationWatch.current !== null) navigator.geolocation.clearWatch(locationWatch.current)
        locationWatch.current = null
        setTrackingJobId(null)
      }
    }, error => {
      setMessage(error.message)
      if (locationWatch.current !== null) navigator.geolocation.clearWatch(locationWatch.current)
      locationWatch.current = null
      setTrackingJobId(null)
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 })
    setTrackingJobId(job.id)
    setMessage('Location sharing started while this page is open. You can stop it at any time.')
  }

  function stopLocationTracking() {
    if (locationWatch.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatch.current)
    locationWatch.current = null
    setTrackingJobId(null)
    setMessage('Location sharing stopped.')
  }

  async function driverProgress(job: DeliveryRow, next: string) {
    if (!supabase) return
    const { error } = await supabase.rpc('transition_driver_delivery_job', {
      p_delivery_job_id: job.id, p_next_status: next,
    })
    if (error) setMessage(error.message)
    else {
      if (next === 'delivered' && trackingJobId === job.id) stopLocationTracking()
      setMessage('Delivery status updated.')
      await loadDriverJobs()
    }
  }

  const [driverJobs, setDriverJobs] = useState<DeliveryRow[]>([])
  const [driverOrders, setDriverOrders] = useState<OrderRow[]>([])
  const [driverNotifications, setDriverNotifications] = useState<Database['public']['Tables']['user_notifications']['Row'][]>([])
  const [driverNotificationsBusy, setDriverNotificationsBusy] = useState(false)

  const loadDriverJobs = useCallback(async () => {
    if (!supabase || !session) return
    const [jobResult, notificationResult] = await Promise.all([
      supabase.from('delivery_jobs').select('*').eq('assigned_driver_user_id', session.user.id).order('created_at', { ascending: false }),
      supabase.from('user_notifications').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(8),
    ])
    if (jobResult.error) { setMessage(jobResult.error.message); return }
    const jobs = jobResult.data ?? []
    setDriverJobs(jobs)
    if (notificationResult.error) {
      // Assignment notifications are supplemental; they must not hide active delivery tasks.
      setDriverNotifications([])
      setMessage('Your delivery tasks loaded, but notifications could not be refreshed.')
    } else {
      setDriverNotifications(notificationResult.data ?? [])
    }
    const orderIds = jobs.map(job => job.order_id)
    if (orderIds.length) {
      const { data: orderRows, error: orderError } = await supabase.from('merchant_orders').select('*').in('id', orderIds)
      if (orderError) {
        setDriverOrders([])
        setMessage('Your delivery tasks loaded, but order details could not be refreshed.')
        return
      }
      setDriverOrders(orderRows ?? [])
    } else setDriverOrders([])
  }, [session?.user.id])

  useEffect(() => { if (tab === 'driver') void loadDriverJobs() }, [tab, loadDriverJobs])

  useEffect(() => {
    if (!trackingJobId) return
    const stillAssignedAndOpen = driverJobs.some(job =>
      job.id === trackingJobId && !['delivered','cancelled','failed'].includes(job.status)
    )
    if (!stillAssignedAndOpen) {
      if (locationWatch.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatch.current)
      locationWatch.current = null
      setTrackingJobId(null)
    }
  }, [driverJobs, trackingJobId])

  useEffect(() => {
    if (!supabase || !session || tab !== 'driver') return
    const channel = supabase.channel('driver-notifications-' + session.user.id)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'user_notifications',
        filter: 'user_id=eq.' + session.user.id,
      }, () => { void loadDriverJobs() })
      .subscribe()
    return () => { void supabase?.removeChannel(channel) }
  }, [session?.user.id, tab, loadDriverJobs])

  async function markDriverNotificationRead(notificationId: string) {
    if (!supabase || !session) return
    setDriverNotificationsBusy(true)
    try {
      const { error } = await supabase.from('user_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId)
        .eq('user_id', session.user.id)
      if (error) throw error
      setDriverNotifications(current => current.map(item =>
        item.id === notificationId ? { ...item, read_at: new Date().toISOString() } : item
      ))
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setDriverNotificationsBusy(false)
    }
  }

  const selectedProductCount = products.length
  const activeIntegrationCount = integrations.filter(item => item.status === 'connected' || item.status === 'active').length
  const currency = currentStore?.currency_code ?? 'TZS'

  if (!isSupabaseConfigured) return <div className="merchant-auth-shell"><EmptyState icon={ShieldCheck} title="Business workspace is not connected" detail="The Solo Basket database configuration is missing. Add the project's public Supabase URL and publishable key to the deployment environment."/><button onClick={onExit}>Return to shopping</button></div>
  if (authLoading) return <div className="merchant-auth-shell"><div className="merchant-loader"/><p>Connecting your business workspace…</p></div>
  if (!session) return <div className="merchant-auth-shell">
    <div className="merchant-auth-card">
      <button className="merchant-back-link" onClick={onExit}><ArrowLeft size={15}/> Back to Solo Basket</button>
      <div className="merchant-brand-mark"><Store size={23}/></div>
      <span className="merchant-eyebrow">SOLO BASKET FOR BUSINESS</span>
      <h1>{authMode === 'signin' ? 'Your business, connected.' : 'Create your business access.'}</h1>
      <p>Connect your shop, restaurant or store to one shared commerce network. Use the same Solo Basket account as your shopper profile.</p>
      <form onSubmit={signIn} className="merchant-form">
        <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="email" placeholder="you@business.com"/></label>
        <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} required autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} minLength={8} placeholder="At least 8 characters"/></label>
        {authMessage && <p className="merchant-form-message">{authMessage}</p>}
        <button className="merchant-primary" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign in to business' : 'Create account'} <ArrowRight size={16}/></button>
      </form>
      <button className="merchant-auth-switch" onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAuthMessage('') }}>
        {authMode === 'signin' ? 'New to Solo Basket? Create an account' : 'Already have an account? Sign in'}
      </button>
      <small>Merchant workspaces are verified before their products become visible to shoppers.</small>
    </div>
  </div>

  if (!retailer && tab !== 'driver') return <div className="merchant-onboarding-shell">
    <header className="merchant-onboarding-top"><button className="merchant-back-link" onClick={onExit}><ArrowLeft size={15}/> Solo Basket</button><span>MERCHANT ONBOARDING</span><button className="merchant-logout" onClick={() => void supabase?.auth.signOut()}><LogOut size={15}/> Sign out</button></header>
    <form className="merchant-onboarding-card" onSubmit={createBusiness}>
      <span className="merchant-eyebrow">START SELLING ON SOLO BASKET</span>
      <h1>Set up your business space.</h1>
      <p>Tell us what you sell. We will configure the right workspace for your products, menus, options and orders.</p>
      <div className="merchant-type-grid">{merchantTypes.map(type => <button type="button" key={type.value} className={businessCategory === type.value ? 'merchant-type-card selected' : 'merchant-type-card'} onClick={() => setBusinessCategory(type.value)}><type.icon size={21}/><b>{type.title}</b><small>{type.detail}</small></button>)}</div>
      <div className="merchant-form-grid">
        <label>Business name<input value={businessName} onChange={event => setBusinessName(event.target.value)} required placeholder="e.g. Mlimani Fresh Market"/></label>
        <label>Business phone<input value={businessPhone} onChange={event => setBusinessPhone(event.target.value)} placeholder="+255…"/></label>
        <label>Business email<input type="email" value={businessEmail} onChange={event => setBusinessEmail(event.target.value)} placeholder="orders@business.com"/></label>
        <label>Primary city<input value={businessCity} onChange={event => setBusinessCity(event.target.value)} required/></label>
        <label className="wide">Main business address<input value={businessAddress} onChange={event => setBusinessAddress(event.target.value)} placeholder="Street, building or area"/></label>
      </div>
      {message && <p className="merchant-form-message">{message}</p>}
      <button className="merchant-primary" disabled={onboardingBusy}>{onboardingBusy ? 'Creating workspace…' : 'Create my business workspace'} <ArrowRight size={16}/></button>
      <small>Your business starts in private draft mode. You can add products and locations before requesting activation.</small>
    </form>
  </div>

  const isDriverView = tab === 'driver' || window.location.pathname === '/driver'
  const canManageCatalogue = ['owner','admin','manager','catalog_manager'].includes(role ?? '')
  const canViewInsights = ['owner','admin','manager','analyst'].includes(role ?? '')
  const pageTitle = isDriverView ? 'Driver workspace' : nav.find(item => item.id === tab)?.label ?? 'Overview'

  function navigate(nextTab: PortalTab) {
    setTab(nextTab)
    const path = nextTab === 'driver' ? '/driver' : '/merchant'
    if (window.location.pathname !== path) window.history.pushState({}, '', path)
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (isDriverView) return <div className="merchant-portal-shell driver-shell">
    <header className="merchant-topbar"><button className="merchant-brand" onClick={() => navigate('overview')}><span><Store size={21}/></span><b>Solo Basket</b><small>DRIVER</small></button><div className="merchant-top-actions"><span>{session.user.email}</span><button onClick={() => void supabase?.auth.signOut()}><LogOut size={16}/> Sign out</button></div></header>
    <main className="merchant-driver-main">
      <div className="merchant-page-heading"><div><span className="merchant-eyebrow">DELIVERY OPERATIONS</span><h1>Driver workspace</h1><p>Your assigned deliveries and current delivery progress.</p></div><button className="merchant-secondary" onClick={() => void loadDriverJobs()}><RefreshCw size={15}/> Refresh</button></div>
      <div className="merchant-privacy-note"><ShieldCheck size={17}/><span>Location is shared only after you start it, while this page is open. Stop sharing when your shift or delivery ends.</span></div>
      <section className="merchant-driver-notifications">
        <div className="merchant-driver-notifications-head">
          <div><span className="merchant-eyebrow">ASSIGNMENTS & UPDATES</span><h2>Driver updates</h2></div>
          <span>{driverNotifications.filter(item => !item.read_at).length} unread</span>
        </div>
        {driverNotifications.length ? <div className="merchant-driver-notification-list">
          {driverNotifications.map(notification => <article className={!notification.read_at ? 'merchant-driver-notification unread' : 'merchant-driver-notification'} key={notification.id}>
            <div><b>{notification.title}</b><p>{notification.body}</p><small>{new Date(notification.created_at).toLocaleString('en-TZ',{dateStyle:'medium',timeStyle:'short'})}</small></div>
            {!notification.read_at && <button disabled={driverNotificationsBusy} onClick={() => void markDriverNotificationRead(notification.id)}>Mark read</button>}
          </article>)}
        </div> : <p className="merchant-driver-notifications-empty">New delivery assignments and changes will appear here.</p>}
      </section>
      {driverJobs.length ? driverJobs.map(job => {
        const order = driverOrders.find(item => item.id === job.order_id)
        const next: Record<string,string> = { assigned: 'driver_to_store', driver_to_store: 'collecting', collecting: 'out_for_delivery', out_for_delivery: 'delivered' }
        const labels: Record<string,string> = { assigned: 'Start journey to store', driver_to_store: 'Arrived at store · Start collection', collecting: 'Collected order · Start delivery', out_for_delivery: 'Mark as delivered' }
        return <article className="merchant-driver-card" key={job.id}>
          <div className="merchant-driver-card-head"><div><span className="merchant-eyebrow">DELIVERY TASK</span><h2>{order?.order_code ?? shortId(job.order_id)}</h2></div><Badge tone={job.status === 'delivered' ? 'green' : 'blue'}>{job.status.replaceAll('_',' ')}</Badge></div>
          <div className="merchant-driver-facts"><div><small>Delivery address</small><b>{String((order?.delivery_address as Record<string,unknown> | undefined)?.address_line ?? 'Address not provided')}</b></div><div><small>Customer contact</small><b>{String((order?.delivery_address as Record<string,unknown> | undefined)?.phone ?? 'Contact through retailer')}</b></div><div><small>ETA estimate</small><b>{job.eta_minutes ? job.eta_minutes + ' minutes' : 'Not provided'}</b></div></div>
          {job.current_latitude !== null && job.current_longitude !== null && <a className="merchant-map-link" href={'https://www.openstreetmap.org/?mlat='+job.current_latitude+'&mlon='+job.current_longitude+'#map=16/'+job.current_latitude+'/'+job.current_longitude} target="_blank" rel="noreferrer"><MapPin size={15}/> Open current location on map <ExternalLink size={13}/></a>}
          <div className="merchant-driver-actions">
            {job.status !== 'delivered' && job.status !== 'cancelled' && <button className="merchant-secondary" onClick={() => trackingJobId === job.id ? stopLocationTracking() : void startLocationTracking(job)}>{trackingJobId === job.id ? 'Stop location sharing' : 'Share live location'}</button>}
            {next[job.status] && <button className="merchant-primary" disabled={job.status === 'collecting' && order?.status !== 'ready_for_dispatch'} onClick={() => void driverProgress(job,next[job.status])}>{labels[job.status]} <ArrowRight size={15}/></button>}
          </div>
        </article>
      }) : <EmptyState icon={Truck} title="No deliveries assigned yet" detail="When a connected merchant assigns a delivery to your account, it will appear here."/>}
    </main>
    {message && <div className="merchant-toast" role="status">{message}<button onClick={() => setMessage('')}><X size={14}/></button></div>}
  </div>

  if (!retailer) return null

  return <div className="merchant-portal-shell">
    <aside className="merchant-sidebar">
      <button className="merchant-brand" onClick={onExit}><span><Store size={21}/></span><b>Solo Basket</b><small>FOR BUSINESS</small></button>
      <div className="merchant-business-switch"><span className="merchant-business-avatar">{retailer.name.slice(0,1).toUpperCase()}</span><span><b>{retailer.name}</b><small>{retailer.merchant_type.replaceAll('_',' ')}</small></span><ChevronDown size={14}/></div>
      <nav className="merchant-nav">
        {groupedNav.map(group => <section key={group.group}><label>{group.group}</label>{group.items.filter(item => item.id !== 'intelligence' || canViewInsights).map(item => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={18}/>{item.label}{item.id === 'orders' && pendingOrders.length > 0 && <i>{pendingOrders.length}</i>}</button>)}</section>)}
      </nav>
      <div className="merchant-sidebar-footer"><div><ShieldCheck size={17}/><span><b>Protected workspace</b><small>Merchant access is role-controlled</small></span></div><button onClick={onExit}><Globe2 size={16}/> Shopper experience</button><button onClick={() => void supabase?.auth.signOut()}><LogOut size={16}/> Sign out</button></div>
    </aside>
    <main className="merchant-main">
      <header className="merchant-topbar"><div className="merchant-breadcrumb"><span>Business</span><b>/</b><strong>{pageTitle}</strong></div><div className="merchant-top-actions"><span className="merchant-account-chip">{session.user.email}</span><Badge tone={retailer.status === 'active' ? 'green' : 'amber'}>{retailer.status === 'active' ? 'Verified business' : 'Pending verification'}</Badge><button aria-label="Refresh workspace" onClick={() => void loadData(true)} disabled={refreshing}><RefreshCw size={16}/></button></div></header>
      <div className="merchant-content">
        {retailer.status !== 'active' && <div className="merchant-verification-banner"><Clock3 size={18}/><div><b>Your business workspace is in private setup mode.</b><span>You can prepare your catalogue and locations. Shoppers will not see your listings until the business is verified and activated.</span></div><Badge tone="amber">Pending review</Badge></div>}
        <div className="merchant-page-heading"><div><span className="merchant-eyebrow">{retailer.name.toUpperCase()}</span><h1>{pageTitle}</h1><p>{tab === 'overview' ? 'One workspace for your shop, orders, products and business intelligence.' : 'Manage this part of your business on Solo Basket.'}</p></div><button className="merchant-secondary" onClick={() => void loadData(true)} disabled={refreshing}><RefreshCw size={15}/> {refreshing ? 'Refreshing…' : 'Refresh data'}</button></div>
        {message && <div className="merchant-inline-message" role="status">{message}<button onClick={() => setMessage('')}><X size={14}/></button></div>}
        {dataLoading && !stores.length && !products.length && !orders.length ? <div className="merchant-loading"><div className="merchant-loader"/>Loading your business data…</div> : null}

        {tab === 'overview' && <div className="merchant-view">
          <div className="merchant-stat-grid">
            <div><span><ShoppingBag size={18}/></span><small>Total orders</small><b>{orders.length}</b><em>{pendingOrders.length} need attention</em></div>
            <div><span><Package size={18}/></span><small>Products</small><b>{selectedProductCount}</b><em>{publishedProducts.length} published</em></div>
            <div><span><MapPin size={18}/></span><small>Locations</small><b>{stores.length}</b><em>{stores.filter(item => item.status === 'active').length} active</em></div>
            <div><span><CircleDollarSign size={18}/></span><small>Paid order value</small><b>{formatMoney(totalOrderValue,currency)}</b><em>Recorded paid orders only</em></div>
          </div>
          <div className="merchant-two-col">
            <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Order activity</h2><p>Recent orders recorded for this business</p></div><button onClick={() => navigate('orders')}>View orders <ArrowRight size={14}/></button></div>
              {orders.slice(0,5).length ? <div className="merchant-table-wrap"><table><thead><tr><th>Order</th><th>Placed</th><th>Status</th><th>Total</th></tr></thead><tbody>{orders.slice(0,5).map(order => <tr key={order.id}><td><b>{order.order_code}</b></td><td>{new Date(order.created_at).toLocaleDateString()}</td><td><Badge tone={order.status === 'delivered' ? 'green' : order.status === 'rejected' || order.status === 'cancelled' ? 'red' : 'blue'}>{order.status.replaceAll('_',' ')}</Badge></td><td>{formatMoney(order.total_amount ?? order.subtotal,order.currency_code)}</td></tr>)}</tbody></table></div> : <EmptyState icon={ShoppingBag} title="No orders yet" detail="Orders from shoppers will appear here after your business is connected and published."/>}
            </section>
            <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Business readiness</h2><p>What is configured in your workspace</p></div></div>
              <div className="merchant-readiness">{[
                ['Business profile',true],['Primary location',stores.length>0],['Product catalogue',products.length>0],['Published storefront',retailer.status==='active' && publishedProducts.length>0],['Partner connection',activeIntegrationCount>0],
              ].map(([label,done])=><div key={String(label)}><span className={done?'done':''}>{done?<Check size={14}/>:<Clock3 size={14}/>}</span><b>{label}</b><small>{done?'Ready':'Not complete'}</small></div>)}</div>
            </section>
          </div>
          <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Quick actions</h2><p>Continue setting up the parts of your business that matter most</p></div></div><div className="merchant-quick-actions">
            <button onClick={() => navigate('catalogue')}><Plus size={19}/><b>Add products</b><small>Create or import a catalogue</small></button>
            <button onClick={() => navigate('stores')}><MapPin size={19}/><b>Add a location</b><small>Register another branch</small></button>
            <button onClick={() => navigate('integrations')}><Link2 size={19}/><b>Connect systems</b><small>POS, inventory or API</small></button>
            <button onClick={() => navigate('intelligence')}><BarChart3 size={19}/><b>View intelligence</b><small>Understand demand signals</small></button>
          </div></section>
        </div>}

        {tab === 'orders' && <div className="merchant-view"><div className="merchant-toolbar"><div><b>{orders.length} orders</b><span>Orders are visible only to your authorised business team.</span></div><select value={selectedStoreId} onChange={event => setSelectedStoreId(event.target.value)}><option value="">All locations</option>{stores.map(store => <option key={store.id} value={store.id}>{store.name}</option>)}</select></div>
          <section className="merchant-panel">{orders.filter(order => !selectedStoreId || order.store_id === selectedStoreId).length ? <div className="merchant-order-list">{orders.filter(order => !selectedStoreId || order.store_id === selectedStoreId).map(order => <article className="merchant-order-card" key={order.id}>
            <div className="merchant-order-heading"><div><span className="merchant-eyebrow">{order.fulfillment_type.toUpperCase()} · {new Date(order.created_at).toLocaleString()}</span><h2>{order.order_code}</h2></div><div><Badge tone={order.payment_status === 'paid' ? 'green' : order.payment_status === 'failed' ? 'red' : 'amber'}>{order.payment_status.replaceAll('_',' ')}</Badge><Badge tone="blue">{order.status.replaceAll('_',' ')}</Badge></div></div>
            <div className="merchant-order-lines">{order.items.map(item => {const options=selectedOptionNames(item.selected_options_snapshot);return <div key={item.id}><span>{item.quantity} × {item.product_name_snapshot}{options.length>0&&<small className="merchant-order-option-names">{options.join(', ')}</small>}</span><b>{formatMoney(item.line_total,order.currency_code)}</b></div>})}</div>
            <div className="merchant-order-footer"><div><small>{stores.find(store => store.id === order.store_id)?.name ?? 'Store'}</small><b>{formatMoney(order.total_amount ?? order.subtotal,order.currency_code)}</b></div>
              <div className="merchant-order-actions">
                {order.status === 'submitted' && <><button className="merchant-secondary danger" onClick={() => void updateOrder(order,'rejected')}>Decline</button><button className="merchant-primary" disabled={order.payment_status !== 'paid'} onClick={() => void updateOrder(order,'accepted')}>Accept order <ArrowRight size={14}/></button></>}
                {order.status === 'accepted' && <button className="merchant-primary" onClick={() => void updateOrder(order,'preparing')}>Start preparing</button>}
                {order.status === 'preparing' && <button className="merchant-primary" onClick={() => void updateOrder(order,'ready_for_dispatch')}>Mark ready</button>}
                {order.status === 'ready_for_dispatch' && order.fulfillment_type === 'delivery' && <button className="merchant-secondary" onClick={() => { setDeliveryAssignOrder(order.id); setTab('delivery') }}>Assign driver</button>}
                {order.status === 'ready_for_dispatch' && order.fulfillment_type === 'pickup' && <button className="merchant-primary" onClick={() => void updateOrder(order,'delivered')}>Complete pickup</button>}
                {order.status === 'out_for_delivery' && <Badge tone="blue">Driver en route</Badge>}
                {order.status === 'delivered' && <Badge tone="green">{order.shopper_confirmed_at ? 'Receipt confirmed' : 'Delivered'}</Badge>}
              </div>
            </div>
          </article>)}</div> : <EmptyState icon={ShoppingBag} title="No orders in this view" detail="When a shopper submits a paid order, it will appear here with the basket, payment state and processing actions."/>}</section>
        </div>}

        {tab === 'storefront' && <div className="merchant-view">
          <section className="merchant-panel">
            <div className="merchant-panel-head"><div><h2>Storefront identity</h2><p>Give shoppers the information and business image they will see when your store is approved.</p></div><Badge tone={storefront?.is_published ? 'green' : 'amber'}>{storefront?.is_published ? 'Published' : 'Private draft'}</Badge></div>
            <form className="merchant-form" onSubmit={saveStorefrontProfile}>
              <div className="merchant-form-grid">
                <label>Storefront name<input value={storefront?.display_name ?? retailer.name} disabled/></label>
                <label>Short tagline<input value={storefrontTagline} onChange={event=>setStorefrontTagline(event.target.value)} maxLength={140} placeholder="A short line about your business"/></label>
                <label>Public phone<input value={storefrontPublicPhone} onChange={event=>setStorefrontPublicPhone(event.target.value)} placeholder="+255…"/></label>
                <label>Public email<input type="email" value={storefrontPublicEmail} onChange={event=>setStorefrontPublicEmail(event.target.value)} placeholder="orders@business.com"/></label>
                <label>Website URL<input type="url" value={storefrontWebsiteUrl} onChange={event=>setStorefrontWebsiteUrl(event.target.value)} placeholder="https://…"/></label>
                <label>Logo image URL<input type="url" value={storefrontLogoUrl} onChange={event=>setStorefrontLogoUrl(event.target.value)} placeholder="https://…"/></label>
                <label className="wide">Cover image URL<input type="url" value={storefrontCoverUrl} onChange={event=>setStorefrontCoverUrl(event.target.value)} placeholder="https://…"/></label>
              </div>
              <label>About your business<textarea rows={4} value={storefrontAbout} onChange={event=>setStorefrontAbout(event.target.value)} maxLength={1500} placeholder="Describe what you sell, who you serve and what shoppers can expect."/></label>
              <button className="merchant-primary" disabled={storefrontBusy || !storefront}>{storefrontBusy ? 'Saving storefront…' : 'Save storefront profile'} <Check size={15}/></button>
              <small className="merchant-field-help">Only HTTPS links are accepted. A saved profile is not automatically published; Solo Basket verification is required first.</small>
            </form>
          </section><div className="merchant-two-col"><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Public storefront</h2><p>Your own business presence inside the Solo Basket marketplace</p></div><Badge tone={retailer.status === 'active' ? 'green' : 'amber'}>{retailer.status === 'active' ? 'Eligible for publishing' : 'Private draft'}</Badge></div>
          <div className="merchant-storefront-preview"><div className="merchant-storefront-cover">{retailer.cover_image_url ? <img src={retailer.cover_image_url} alt="Business cover"/> : <Store size={35}/>}</div><span className="merchant-storefront-logo">{retailer.logo_url ? <img src={retailer.logo_url} alt="Business logo"/> : retailer.name.slice(0,1)}</span><h2>{retailer.name}</h2><p>{retailer.description || 'Add a description to tell shoppers what makes your business useful.'}</p><small>{retailer.merchant_type.replaceAll('_',' ')} · {stores.length} locations · {publishedProducts.length} published listings</small></div>
        </section><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Storefront guidelines</h2><p>What shoppers will see after publication</p></div></div><div className="merchant-guidelines"><div><Check size={16}/><span><b>Product-led discovery</b><small>Products, menus and categories are searchable.</small></span></div><div><Check size={16}/><span><b>Business identity</b><small>Clear name, contact details and business category.</small></span></div><div><Check size={16}/><span><b>Honest availability</b><small>Only publish current prices and supported stock information.</small></span></div><div><ShieldCheck size={16}/><span><b>Verified seller access</b><small>Public visibility follows business activation.</small></span></div></div></section></div>
        </div>}

        {tab === 'catalogue' && <div className="merchant-view"><div className="merchant-two-col catalogue-setup"><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Add a product or listing</h2><p>Products, groceries, fashion items and prepared meals share one listing system.</p></div></div>
          {!currentStore ? <EmptyState icon={MapPin} title="Add a business location first" detail="Each price needs to belong to a location. Add your first location before creating priced listings."/> : <form className="merchant-form" onSubmit={addProduct}>
            <label>Product or menu item name<input value={productName} onChange={event => setProductName(event.target.value)} required placeholder="e.g. Fresh tomatoes / Chicken biryani"/></label>
            <div className="merchant-form-grid"><label>SKU / internal code<input value={productSku} onChange={event => setProductSku(event.target.value)} required placeholder="TOM-001"/></label><label>Price (TZS)<input type="number" value={productPrice} onChange={event => setProductPrice(event.target.value)} min="0" step="1" required placeholder="3500"/></label><label>Pack quantity<input type="number" value={productPack} onChange={event => setProductPack(event.target.value)} min="0.001" step="0.001"/></label><label>Unit<input value={productUnit} onChange={event => setProductUnit(event.target.value)} placeholder="each / kg / size"/></label><label>Brand<input value={productBrand} onChange={event => setProductBrand(event.target.value)} placeholder="Optional"/></label><label>Category label<input value={productCategory} onChange={event => setProductCategory(event.target.value)} placeholder="Grocery / Men's wear"/></label></div>
            <label>Listing type<select value={productListingType} onChange={event => setProductListingType(event.target.value)}><option value="product">General product</option><option value="grocery">Grocery</option><option value="prepared_meal">Ready-made meal</option><option value="fashion_item">Fashion item</option><option value="digital_item">Digital item</option><option value="service">Service</option><option value="other">Other</option></select></label>
            <label>Image URL (optional)<input type="url" value={productImage} onChange={event => setProductImage(event.target.value)} placeholder="https://…"/></label>
            <label>Product options (optional)<textarea value={productOptionGroupsText} onChange={event => setProductOptionGroupsText(event.target.value)} rows={4} placeholder={'Size! | single | Regular:0, Large:2500\\nColour | single | Black, Navy\\nAdd-ons | multiple | Extra cheese:1500, Avocado:1200'}/></label>
            <small className="merchant-field-help">One group per line: group name[!] | single or multiple | option name:extra TZS. Add ! after a group name to require a choice. Leave off :price for an included option. Example: Extra cheese:1500.</small>
            <button className="merchant-primary" disabled={productBusy}>{productBusy ? 'Saving product…' : 'Save as draft'} <Plus size={15}/></button>
          </form>}
        </section><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Bulk catalogue upload</h2><p>Bring your first product list into your workspace.</p></div></div>{currentStore ? <CsvImport retailerId={retailer.id} storeId={currentStore.id} onImported={() => void loadData(true)}/> : <p className="merchant-muted">Add a location to enable CSV import.</p>}</section></div>
          <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Products and listings</h2><p>{products.length} listings across your business</p></div><select value={selectedStoreId} onChange={event => setSelectedStoreId(event.target.value)}><option value="">All locations</option>{stores.map(store => <option key={store.id} value={store.id}>{store.name}</option>)}</select></div>
            {products.length ? <div className="merchant-table-wrap"><table><thead><tr><th>Listing</th><th>SKU</th><th>Type</th><th>Price</th><th>Visibility</th><th></th></tr></thead><tbody>{products.map(product => <tr key={product.id}><td><div className="merchant-product-cell"><span>{product.catalog?.name?.slice(0,1) ?? 'P'}</span><div><b>{product.display_name || product.catalog?.name || 'Unnamed listing'}</b><small>{product.catalog?.brand || listingCategory(product.attributes as Json)}</small></div></div></td><td>{product.retailer_sku}</td><td>{product.listing_type.replaceAll('_',' ')}</td><td>{formatMoney(product.currentPrice,currency)}</td><td><Badge tone={product.is_published && retailer.status === 'active' ? 'green' : 'amber'}>{product.is_published ? retailer.status === 'active' ? 'Published' : 'Waiting for activation' : 'Draft'}</Badge></td><td><button className="merchant-small-action" disabled={!canManageCatalogue || retailer.status !== 'active'} onClick={() => void publishProduct(product)}>{product.is_published ? 'Unpublish' : 'Publish'}</button></td></tr>)}</tbody></table></div> : <EmptyState icon={Package} title="Your catalogue is empty" detail="Add products one at a time or import a CSV to begin building your shop."/>}
          </section>
        </div>}

        {tab === 'stores' && <div className="merchant-view"><div className="merchant-two-col"><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Add a location</h2><p>Branches, restaurant locations or dispatch points</p></div></div><form className="merchant-form" onSubmit={addStore}><label>Location name<input value={storeName} onChange={event => setStoreName(event.target.value)} required placeholder="e.g. Mlimani City branch"/></label><label>Address<input value={storeAddress} onChange={event => setStoreAddress(event.target.value)} placeholder="Street, building, area"/></label><label>City<input value={storeCity} onChange={event => setStoreCity(event.target.value)} required/></label><button className="merchant-primary" disabled={storeBusy}>{storeBusy ? 'Saving…' : 'Add location'} <Plus size={15}/></button></form></section>
          <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Your business locations</h2><p>Each location has its own prices and operating status.</p></div></div>{fulfilmentStoreId && <form className="merchant-fulfilment-form" onSubmit={saveStoreFulfilment}>
            <div className="merchant-panel-head"><div><h2>Configure fulfilment</h2><p>{stores.find(store => store.id === fulfilmentStoreId)?.name ?? 'Selected location'}</p></div><button type="button" className="merchant-secondary" onClick={() => setFulfilmentStoreId(null)}><X size={14}/> Close</button></div>
            <div className="merchant-fulfilment-options">
              <label><input type="checkbox" checked={fulfilmentDeliveryEnabled} onChange={event => setFulfilmentDeliveryEnabled(event.target.checked)}/><span><Truck size={16}/><b>Home delivery</b><small>Allow shoppers to request delivery from this location.</small></span></label>
              <label><input type="checkbox" checked={fulfilmentPickupEnabled} onChange={event => setFulfilmentPickupEnabled(event.target.checked)}/><span><MapPin size={16}/><b>Store pickup</b><small>Allow shoppers to collect orders at this location.</small></span></label>
            </div>
            {fulfilmentDeliveryEnabled && <label className="merchant-form-label">Default delivery fee (TZS)<input type="number" min="0" step="1" value={fulfilmentDeliveryFee} onChange={event => setFulfilmentDeliveryFee(event.target.value)} required placeholder="e.g. 3000"/></label>}
            <label className="merchant-form-label">Minimum order amount (TZS)<input type="number" min="0" step="1" value={fulfilmentMinimumOrder} onChange={event => setFulfilmentMinimumOrder(event.target.value)} placeholder="Optional"/></label>
            <label className="merchant-form-label">Delivery instructions<textarea rows={2} value={fulfilmentNotes} onChange={event => setFulfilmentNotes(event.target.value)} placeholder="Service areas, delivery notes or customer instructions"/></label>
            <button className="merchant-primary" disabled={fulfilmentBusy}>{fulfilmentBusy ? 'Saving…' : 'Save fulfilment settings'} <Check size={15}/></button>
          </form>}
          {stores.length ? stores.map(store => <div className="merchant-location-row" key={store.id}><span><MapPin size={19}/></span><div><b>{store.name}</b><small>{store.address_line || store.city || 'Address not yet provided'} · {store.city} · {store.delivery_enabled ? 'Delivery enabled' : 'No delivery'} · {store.pickup_enabled ? 'Pickup enabled' : 'No pickup'}</small></div><Badge tone={store.status === 'active' ? 'green' : 'amber'}>{store.status}</Badge><button className="merchant-small-action" onClick={() => editStoreFulfilment(store)}>Fulfilment</button></div>) : <EmptyState icon={MapPin} title="No locations yet" detail="Add the location where your goods or meals are prepared and dispatched."/>}</section></div></div>}

        {tab === 'recipes' && <div className="merchant-view"><div className="merchant-two-col"><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Add a menu item or recipe</h2><p>Restaurants can list ready-made meals; recipe publishers can share cooking instructions and ingredient lists.</p></div></div><form className="merchant-form" onSubmit={addRecipe}>
            <label>Name<input value={recipeName} onChange={event => setRecipeName(event.target.value)} required placeholder="e.g. Coconut chicken pilau"/></label>
            <label>Description<textarea value={recipeDescription} onChange={event => setRecipeDescription(event.target.value)} rows={2} placeholder="Describe the meal or recipe"/></label>
            <div className="merchant-form-grid"><label>Meal type<select value={recipeType} onChange={event => setRecipeType(event.target.value)}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option><option value="main">Main meal</option><option value="other">Other</option></select></label><label>Default servings<input type="number" min="1" max="100" value={recipeServings} onChange={event => setRecipeServings(event.target.value)}/></label></div>
            <label>Image URL (optional)<input type="url" value={recipeImageUrl} onChange={event => setRecipeImageUrl(event.target.value)} placeholder="https://…"/></label>
            <label>Ingredients (one per line)<textarea value={recipeIngredientsText} onChange={event => setRecipeIngredientsText(event.target.value)} rows={5} placeholder={'Long grain rice | 0.5 | kg | optional-product-uuid\nFresh tomatoes | 250 | g\nCooking oil | 30 | ml'}/></label>
            <small className="merchant-field-help">Use: ingredient name | quantity | unit. Exact matches to this business’s active catalogue are linked automatically. Add an optional fourth catalogue product ID only when you need to choose a specific match.</small>
            <label>Cooking instructions (one step per line)<textarea value={recipeInstructionsText} onChange={event => setRecipeInstructionsText(event.target.value)} rows={5} placeholder={'Prepare and wash ingredients\nCook until ready\nServe while warm'}/></label>
            <button className="merchant-primary" disabled={recipeBusy}>{recipeBusy ? 'Saving…' : 'Save recipe or menu draft'} <Plus size={15}/></button>
          </form></section>
          <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Your menus and recipes</h2><p>Drafts stay private until you complete their details and publish them.</p></div></div>{recipes.length ? recipes.map(recipe => <div className="merchant-location-row" key={recipe.id}><span><Utensils size={18}/></span><div><b>{recipe.title}</b><small>{recipe.meal_type} · {recipe.default_servings} servings · {recipe.description || 'No description yet'}</small></div><Badge tone={recipe.status === 'published' ? 'green' : 'amber'}>{recipe.status}</Badge><button className="merchant-small-action" disabled={retailer.status !== 'active'} onClick={() => void publishRecipe(recipe)}>{recipe.status === 'published' ? 'Unpublish' : 'Publish'}</button></div>) : <EmptyState icon={Utensils} title="No menus or recipes yet" detail="Start by creating a ready-made meal or a recipe you want shoppers to discover."/>}</section></div></div>}

        {tab === 'delivery' && <div className="merchant-view">
          <div className="merchant-stat-grid"><div><span><Truck size={18}/></span><small>Open deliveries</small><b>{openDeliveries.length}</b><em>Not yet completed</em></div><div><span><Users size={18}/></span><small>Active drivers</small><b>{drivers.length}</b><em>Team accounts with driver role</em></div><div><span><MapPin size={18}/></span><small>Live locations</small><b>{orders.filter(item => item.delivery?.location_updated_at && Date.now() - new Date(item.delivery.location_updated_at).getTime() < 120000).length}</b><em>Updated in the last 2 minutes</em></div><div><span><Check size={18}/></span><small>Delivered</small><b>{orders.filter(item => item.delivery?.status === 'delivered').length}</b><em>Recorded delivery completions</em></div></div>
          {deliveryAssignOrder && <section className="merchant-panel merchant-assignment-panel"><div className="merchant-panel-head"><div><h2>Assign a driver</h2><p>Driver must have an active account and the driver role in this business team.</p></div><button onClick={() => setDeliveryAssignOrder(null)}><X size={16}/></button></div><form className="merchant-form" onSubmit={assignDriver}><label>Driver account<select value={driverUserId} onChange={event => {setDriverUserId(event.target.value); const match = drivers.find(item => item.user_id === event.target.value); setDriverName(match ? 'Delivery driver' : '')}} required><option value="">Select a driver</option>{drivers.map(driver => <option key={driver.id} value={driver.user_id}>{shortId(driver.user_id)}</option>)}</select></label><div className="merchant-form-grid"><label>Driver name<input value={driverName} onChange={event => setDriverName(event.target.value)} required/></label><label>Driver phone<input value={driverPhone} onChange={event => setDriverPhone(event.target.value)} required/></label><label>Estimated minutes<input type="number" min="1" max="1440" value={driverEta} onChange={event => setDriverEta(event.target.value)}/></label></div><button className="merchant-primary" disabled={!drivers.length}>Assign delivery <Truck size={15}/></button></form>{!drivers.length && <p className="merchant-muted">No driver accounts have been added yet. Add team members with the driver role after inviting their accounts.</p>}</section>}
          <section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Delivery operations</h2><p>Assignments, progress and verified live location updates.</p></div></div>{orders.filter(item => item.delivery).length ? <div className="merchant-order-list">{orders.filter(item => item.delivery).map(order => <article className="merchant-order-card" key={order.id}><div className="merchant-order-heading"><div><span className="merchant-eyebrow">{order.order_code}</span><h2>{order.delivery?.assigned_driver_name || 'Awaiting driver assignment'}</h2></div><Badge tone={order.delivery?.status === 'delivered' ? 'green' : 'blue'}>{order.delivery?.status.replaceAll('_',' ')}</Badge></div><div className="merchant-driver-facts"><div><small>Driver contact</small><b>{order.delivery?.assigned_driver_phone || 'Not assigned'}</b></div><div><small>Last location update</small><b>{order.delivery?.location_updated_at ? new Date(order.delivery.location_updated_at).toLocaleTimeString() : 'No GPS update'}</b></div><div><small>ETA</small><b>{order.delivery?.eta_minutes ? order.delivery.eta_minutes + ' min' : 'Not set'}</b></div></div><div className="merchant-order-actions">{order.delivery?.current_latitude !== null && order.delivery?.current_longitude !== null && order.delivery?.current_latitude !== undefined && <a className="merchant-secondary" href={'https://www.openstreetmap.org/?mlat='+order.delivery.current_latitude+'&mlon='+order.delivery.current_longitude+'#map=16/'+order.delivery.current_latitude+'/'+order.delivery.current_longitude} target="_blank" rel="noreferrer"><MapPin size={14}/> View GPS location</a>}{order.status === 'ready_for_dispatch' && !order.delivery?.assigned_driver_user_id && <button className="merchant-primary" onClick={() => setDeliveryAssignOrder(order.id)}>Assign driver</button>}</div></article>)}</div> : <EmptyState icon={Truck} title="No delivery jobs yet" detail="Delivery jobs are created with delivery orders and appear here for assignment."/>}</section>
        </div>}

        {tab === 'integrations' && <div className="merchant-view"><div className="merchant-panel"><div className="merchant-panel-head"><div><h2>Connect your business systems</h2><p>One merchant connection layer for catalogues, prices, stock, orders and delivery events.</p></div><Badge tone={activeIntegrationCount ? 'green' : 'amber'}>{activeIntegrationCount} active</Badge></div><div className="merchant-integration-grid">
          {[['CSV catalogue','csv','Import product and price data from a spreadsheet.',FileSpreadsheet],['POS / inventory system','pos','Connect your point-of-sale or stock management system.',Boxes],['Custom API connection','custom_api','Secure server-to-server product, stock and order exchange.',Link2],['Order management','order_api','Send and receive order status updates.',Activity],['Payment settlement','payment','Connect an approved settlement destination.',Wallet]].map(([title,provider,description,Icon]) => {
            const existing = integrations.find(item => item.provider === provider)
            const DisplayIcon = Icon as typeof Link2
            return <article key={String(provider)}><span><DisplayIcon size={21}/></span><div><b>{String(title)}</b><small>{String(description)}</small><Badge tone={existing?.status === 'connected' || existing?.status === 'active' ? 'green' : 'neutral'}>{existing?.status ?? 'Not connected'}</Badge></div><button disabled={Boolean(existing) || !canManageCatalogue} onClick={() => void requestIntegration(String(provider))}>{existing ? 'Requested' : 'Request connection'}</button></article>
          })}</div><p className="merchant-security-note"><ShieldCheck size={16}/> API keys, payment credentials and webhook secrets are never collected in this browser screen. They are handled through the secure server-side connector.</p></div>
          <section className="merchant-panel merchant-api-panel">
            <div className="merchant-panel-head"><div><h2>Solo Basket merchant API</h2><p>Connect your POS, inventory app or custom software through one standard endpoint.</p></div><Badge tone="green">Connector deployed</Badge></div>
            {canManageIntegrations ? <form className="merchant-api-key-form" onSubmit={createApiKey}>
              <label>API key label<input value={apiKeyLabel} onChange={event => setApiKeyLabel(event.target.value)} required minLength={2} maxLength={80} placeholder="e.g. Main POS integration"/></label>
              <button className="merchant-primary" disabled={apiKeyBusy}>{apiKeyBusy ? 'Creating…' : 'Generate API key'} <Plus size={14}/></button>
            </form> : <p className="merchant-muted">Only the business owner, administrator or integration manager can manage API keys.</p>}
            {issuedApiKey && <div className="merchant-issued-key"><div><b>Copy your new key now</b><small>This is the only time the full key will be displayed. Solo Basket stores only a one-way hash.</small></div><code>{issuedApiKey}</code><button className="merchant-secondary" onClick={() => void copyIssuedApiKey()}><Check size={14}/> Copy key</button><button className="merchant-small-action" onClick={() => setIssuedApiKey('')}>Hide key</button></div>}
            {apiKeys.length ? <div className="merchant-api-key-list">{apiKeys.map(key => <article key={key.id}><div><b>{key.label}</b><code>{key.key_prefix}••••••••</code><small>Created {new Date(key.created_at).toLocaleDateString()} · {key.last_used_at ? 'Last used '+new Date(key.last_used_at).toLocaleString() : 'Not used yet'}</small><small>Scopes: {key.scopes.join(', ')}</small></div><Badge tone={key.revoked_at || (key.expires_at && new Date(key.expires_at).getTime()<=Date.now()) ? 'red' : 'green'}>{key.revoked_at ? 'Revoked' : key.expires_at && new Date(key.expires_at).getTime()<=Date.now() ? 'Expired' : 'Active'}</Badge>{!key.revoked_at && (!key.expires_at || new Date(key.expires_at).getTime()>Date.now()) && <button className="merchant-small-action danger" disabled={apiKeyBusy} onClick={() => void revokeApiKey(key.id)}>Revoke</button>}</article>)}</div> : <EmptyState icon={Link2} title="No API keys created" detail="Generate a separate key for each POS or business system you connect."/>}
            <details className="merchant-api-docs"><summary>Connector endpoint and first request</summary><p>Send requests from your business backend. Never put the key into a public website or mobile app.</p><code>{(import.meta.env.VITE_SUPABASE_URL || 'https://YOUR_PROJECT.supabase.co').replace(/\/+$/,'')}/functions/v1/merchant-connect</code><pre>{'POST /functions/v1/merchant-connect\nAuthorization: Bearer sbm_live_YOUR_KEY\nContent-Type: application/json\n\n{\n  "action": "catalog_upsert",\n  "store_id": "YOUR_STORE_UUID",\n  "sku": "RICE-1KG",\n  "name": "Long grain rice",\n  "price": 3500,\n  "pack_quantity": 1,\n  "unit": "kg",\n  "category_slug": "pantry-essentials",\n  "availability": "in_stock",\n  "quantity_available": 120\n}'}</pre><small>Supported actions: catalog_upsert, price_upsert, inventory_upsert, orders_list and order_status_update. New catalogue entries stay unpublished until the merchant reviews them.</small></details>
          </section></div>}

        {tab === 'intelligence' && <div className="merchant-view"><div className="merchant-stat-grid"><div><span><Activity size={18}/></span><small>Consent-based events</small><b>{intelligence.reduce((sum,item) => sum + item.event_count,0)}</b><em>Recorded over the last 30 days</em></div><div><span><Users size={18}/></span><small>Unique sessions</small><b>{intelligence.reduce((sum,item) => sum + item.unique_sessions,0)}</b><em>Summed by event and day; not deduplicated across days</em></div><div><span><Package size={18}/></span><small>Products engaged</small><b>{new Set(intelligence.map(item => item.unique_products)).size ? Math.max(...intelligence.map(item => item.unique_products)) : 0}</b><em>Maximum daily distinct products in a grouped event</em></div><div><span><CircleDollarSign size={18}/></span><small>Paid order value</small><b>{formatMoney(totalOrderValue,currency)}</b><em>From recorded paid merchant orders</em></div></div><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Shopper demand signals</h2><p>Aggregated events that have been recorded with the required consent.</p></div><Badge tone="blue">Last 30 days</Badge></div>{intelligence.length ? <div className="merchant-table-wrap"><table><thead><tr><th>Date</th><th>Event</th><th>Events</th><th>Unique sessions</th><th>Distinct products</th></tr></thead><tbody>{intelligence.map((item,index) => <tr key={item.event_day + item.event_name + index}><td>{item.event_day}</td><td>{item.event_name.replaceAll('_',' ')}</td><td>{item.event_count}</td><td>{item.unique_sessions}</td><td>{item.unique_products}</td></tr>)}</tbody></table></div> : <EmptyState icon={BarChart3} title="Waiting for real shopper activity" detail="There are no consented shopper events available for this business yet. We will not fill this page with sample analytics or invented customer behaviour."/>}</section><p className="merchant-muted">These metrics describe recorded events, not guaranteed purchases or customer intent. Purchase conversion will only be reported when verified order and payment records are connected.</p></div>}

        {tab === 'team' && <div className="merchant-view"><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Business team</h2><p>Current members and the permissions assigned to their accounts.</p></div><Badge>{members.length} members</Badge></div>{members.length ? <div className="merchant-table-wrap"><table><thead><tr><th>Account</th><th>Role</th><th>Access</th><th>Status</th></tr></thead><tbody>{members.map(member => <tr key={member.id}><td><b>{member.user_id === session.user.id ? 'You' : shortId(member.user_id)}</b></td><td>{member.role.replaceAll('_',' ')}</td><td>{member.role === 'owner' || member.role === 'admin' ? 'Business administration' : member.role === 'driver' ? 'Assigned delivery tasks' : member.role === 'analyst' ? 'Aggregated intelligence' : member.role === 'catalog_manager' ? 'Products and prices' : 'Assigned workspace permissions'}</td><td><Badge tone={member.status === 'active' ? 'green' : 'amber'}>{member.status}</Badge></td></tr>)}</tbody></table></div> : <EmptyState icon={Users} title="No team members yet" detail="You are the first business account. Team invitations will be enabled through verified email invitations."/>}<p className="merchant-security-note"><ShieldCheck size={16}/> Team membership and data access are enforced by database policies, not just by hiding buttons.</p></section></div>}

        {tab === 'billing' && <div className="merchant-view merchant-billing-view">
          <div className="merchant-two-col">
            <section className="merchant-panel">
              <div className="merchant-panel-head">
                <div><h2>Merchant subscription</h2><p>Subscription status and billing periods for this business.</p></div>
                <Badge tone={subscription?.status === 'active' ? 'green' : subscription?.status === 'past_due' ? 'amber' : 'neutral'}>{subscription?.status ?? 'Not activated'}</Badge>
              </div>
              <div className="merchant-plan-card">
                <span className="merchant-eyebrow">SOLO BASKET BUSINESS</span>
                <h2>{subscription?.plan_code ?? 'No plan selected'}</h2>
                <p>{subscription?.status === 'active' ? 'Your business subscription is currently active.' : 'There is no active paid subscription for this business.'}</p>
                {subscription?.price_amount !== null && subscription?.price_amount !== undefined && <div className="merchant-subscription-price"><b>{formatMoney(Number(subscription.price_amount),subscription.currency_code)}</b><small>{subscription.billing_interval ? 'per '+subscription.billing_interval.replaceAll('_',' ') : 'Price snapshot'}</small></div>}
                {subscription?.current_period_start && <small>Current period started {new Date(subscription.current_period_start).toLocaleDateString()}</small>}
                {subscription?.current_period_end && <small>Current period ends {new Date(subscription.current_period_end).toLocaleDateString()}</small>}
                {subscription?.next_billing_at && <small>Next billing date {new Date(subscription.next_billing_at).toLocaleDateString()}</small>}
                {subscription?.cancelled_at && <small>Cancellation recorded {new Date(subscription.cancelled_at).toLocaleDateString()}</small>}
                <div className="merchant-billing-lock"><ShieldCheck size={16}/><span><b>Subscription changes are not available yet</b><small>No recurring billing has been activated. A plan, recurring payment method and provider approval must be configured before a subscription can be started or changed.</small></span></div>
              </div>
            </section>
            <section className="merchant-panel">
              <div className="merchant-panel-head"><div><h2>Connected settlement</h2><p>Shopper checkout and merchant proceeds are handled separately from your platform subscription.</p></div></div>
              <div className="merchant-guidelines">
                <div><ShieldCheck size={16}/><span><b>Verified business identity</b><small>Settlement destinations must be approved by the payment provider.</small></span></div>
                <div><CreditCard size={16}/><span><b>One shopper checkout</b><small>Each merchant order is recorded separately under the combined shopper checkout.</small></span></div>
                <div><Wallet size={16}/><span><b>Merchant settlements</b><small>Amounts are routed only through verified provider destinations and recorded payment confirmations.</small></span></div>
              </div>
              {role === 'owner' || role === 'admin' ? <div className="merchant-settlement-list">
                <h3>Settlement destinations</h3>
                {settlementDestinations.length ? settlementDestinations.map(destination => {
                  const verified = destination.status === 'active' && Boolean(destination.verified_at)
                  return <div className="merchant-settlement-row" key={destination.id}>
                    <span><b>{destination.display_label}</b><small>{destination.provider_code.replaceAll('_',' ')} · {destination.destination_type.replaceAll('_',' ')} · {destination.currency_code}</small></span>
                    <span><Badge tone={verified ? 'green' : destination.status === 'suspended' || destination.status === 'removed' ? 'red' : 'amber'}>{verified ? 'Verified' : destination.status.replaceAll('_',' ')}</Badge>{destination.verified_at ? <small>Verified {new Date(destination.verified_at).toLocaleDateString()}</small> : null}</span>
                  </div>
                }) : <p className="merchant-muted">No settlement destination has been recorded for this business. Shopper payments remain unavailable until an approved destination is connected and verified by the provider.</p>}
              </div> : <p className="merchant-muted">Settlement destination details are available to business owners and administrators.</p>}
            </section>
          </div>

          <section className="merchant-panel merchant-billing-catalogue">
            <div className="merchant-panel-head"><div><h2>Available plans</h2><p>Only plans officially published by Solo Basket are shown here.</p></div></div>
            {subscriptionPlans.length ? <div className="merchant-plan-grid">{subscriptionPlans.map(plan=><article className="merchant-published-plan" key={plan.id}>
              <span className="merchant-eyebrow">{plan.billing_interval.toUpperCase()} PLAN</span>
              <h3>{plan.name}</h3>
              <p>{plan.description || 'Business tools and services defined for this plan.'}</p>
              <div className="merchant-subscription-price"><b>{formatMoney(Number(plan.price_amount),plan.currency_code)}</b><small>per {plan.billing_interval.replaceAll('_',' ')}</small></div>
              {Array.isArray(plan.features) && plan.features.length>0 && <ul>{plan.features.map((feature,index)=><li key={index}>{typeof feature==='string' ? feature : JSON.stringify(feature)}</li>)}</ul>}
              <button className="merchant-secondary" disabled><CreditCard size={14}/> Plan activation not yet available</button>
            </article>)}</div> : <div className="merchant-billing-empty"><CreditCard size={22}/><b>No subscription plans are published yet.</b><p>Plan prices and included features will appear here after Solo Basket formally approves the commercial offering. Your business will not be charged while no plan is active.</p></div>}
            <p className="merchant-billing-note">Recurring subscription billing is separate from one-time shopper payments. No recurring charge or automatic renewal is active from this workspace.</p>
          </section>

          <section className="merchant-panel merchant-billing-invoices">
            <div className="merchant-panel-head"><div><h2>Billing history</h2><p>Invoices recorded for this business subscription.</p></div></div>
            {subscriptionInvoices.length ? <div className="merchant-table-wrap"><table className="merchant-table"><thead><tr><th>Plan</th><th>Amount</th><th>Status</th><th>Period</th><th>Created</th></tr></thead><tbody>{subscriptionInvoices.map(invoice=><tr key={invoice.id}>
              <td>{invoice.plan_code}</td>
              <td>{formatMoney(Number(invoice.amount),invoice.currency_code)}</td>
              <td><Badge tone={invoice.status === 'paid' ? 'green' : invoice.status === 'failed' ? 'red' : invoice.status === 'pending' ? 'amber' : 'neutral'}>{invoice.status}</Badge></td>
              <td>{invoice.period_start && invoice.period_end ? new Date(invoice.period_start).toLocaleDateString()+' – '+new Date(invoice.period_end).toLocaleDateString() : '—'}</td>
              <td>{new Date(invoice.created_at).toLocaleDateString()}</td>
            </tr>)}</tbody></table></div> : <div className="merchant-billing-empty"><b>No billing records yet.</b><p>No invoices have been created for this business.</p></div>}
          </section>
        </div>}

        {tab === 'settings' && <div className="merchant-view"><div className="merchant-two-col"><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Business details</h2><p>Core account identity and verification status</p></div></div><div className="merchant-settings-list"><div><small>Legal / trading name</small><b>{retailer.legal_name || retailer.name}</b></div><div><small>Business category</small><b>{retailer.merchant_type.replaceAll('_',' ')}</b></div><div><small>Country</small><b>{retailer.country_code}</b></div><div><small>Business status</small><Badge tone={retailer.status === 'active' ? 'green' : 'amber'}>{retailer.status}</Badge></div><div><small>Public contact</small><b>{retailer.public_email || retailer.public_phone || 'Not supplied'}</b></div><div><small>Workspace role</small><b>{role?.replaceAll('_',' ')}</b></div></div></section><section className="merchant-panel"><div className="merchant-panel-head"><div><h2>Platform access</h2><p>Your merchant and shopper experiences share one account.</p></div></div><div className="merchant-guidelines"><div><Globe2 size={16}/><span><b>Shopper marketplace</b><small>Public storefronts appear after business verification.</small></span></div><div><ShieldCheck size={16}/><span><b>Tenant security</b><small>Every merchant team is restricted to its own records.</small></span></div><div><Activity size={16}/><span><b>Audit and event history</b><small>Important order transitions are recorded as events.</small></span></div></div></section></div></div>}
      </div>
    </main>
    {message && <div className="merchant-toast" role="status">{message}<button onClick={() => setMessage('')} aria-label="Dismiss"><X size={14}/></button></div>}
  </div>
}
