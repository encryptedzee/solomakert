import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Bookmark, CalendarDays, Check, CircleUserRound, Clock3,
  Minus, Plus, Search, Settings, ShoppingBasket, Trash2,
  Wallet, Heart, ChevronRight, LogOut, ChefHat, Truck, MapPin, CreditCard, ShieldCheck, Store,
} from 'lucide-react'
import type { Product } from '../data/catalogue'
import { supabase } from '../lib/supabase'
import ShopperMarketplace from './ShopperMarketplace'
import ShopperOrders from './ShopperOrders'
import './MarketplaceOrders.css'
import type { HouseholdPreferences, HouseholdProfile, MealIngredient, MealPlanRecord, PlannedMealRecord } from '../lib/useShopperAccount'

export type ShopperPage = 'home' | 'marketplace' | 'shop' | 'plan' | 'basket' | 'checkout' | 'saved' | 'orders' | 'account' | 'insights' | 'settings'

const money = (value: number) => new Intl.NumberFormat('en-TZ', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 }).format(value)
const localDate = (date = new Date()) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
const shiftDate = (value: string, days: number) => {
  const date = new Date(value + 'T12:00:00')
  date.setDate(date.getDate() + days)
  return localDate(date)
}

type MeasuredAmount = { value: number; family: 'mass' | 'volume' | 'count' | 'bunch' }

function measureAmount(quantity: number, unit: string, productName = ''): MeasuredAmount | null {
  const normalized = unit.trim().toLowerCase()
  if (normalized === 'kg' || normalized === 'kilogram' || normalized === 'kilograms') return { value: quantity * 1000, family: 'mass' }
  if (normalized === 'g' || normalized === 'gram' || normalized === 'grams') return { value: quantity, family: 'mass' }
  if (normalized === 'l' || normalized === 'litre' || normalized === 'liter' || normalized === 'litres' || normalized === 'liters') return { value: quantity * 1000, family: 'volume' }
  if (normalized === 'ml' || normalized === 'millilitre' || normalized === 'milliliter') return { value: quantity, family: 'volume' }
  if (normalized === 'each' || normalized === 'egg' || normalized === 'eggs' || normalized === 'unit' || normalized === 'units') return { value: quantity, family: 'count' }
  if (normalized === 'bunch' || normalized === 'bunches') return { value: quantity, family: 'bunch' }
  if (normalized === 'pack' || normalized === 'packs') return productName.toLowerCase().includes('egg') ? { value: quantity * 6, family: 'count' } : null
  return null
}

function productPackAmount(product: Product): MeasuredAmount | null {
  const unit = product.unit.trim().toLowerCase()
  const match = unit.match(/^([0-9]+(?:\\.[0-9]+)?)\\s*(kg|g|l|litre|liter|ml|each|unit|units|pack|bunch)$/)
  if (match) return measureAmount(Number(match[1]), match[2], product.name)
  if (unit === 'each') return { value: 1, family: 'count' }
  if (unit === 'bunch') return { value: 1, family: 'bunch' }
  return null
}

function packsForRequirement(product: Product, requirement: MeasuredAmount): number | null {
  const pack = productPackAmount(product)
  if (!pack || pack.family !== requirement.family || pack.value <= 0) return null
  return Math.max(1, Math.ceil(requirement.value / pack.value))
}

type RecipeIngredient = MealIngredient & { productId?: string; isOptional?: boolean }
type Recipe = {
  id: string
  name: string
  description: string
  slot: PlannedMealRecord['meal_slot']
  image: string
  ingredients: RecipeIngredient[]
  duration: number
  baseServings: number
  source: 'sample' | 'merchant'
  instructions: string[]
}
const sampleRecipes: Recipe[] = [
  { id: 'veg-rice', name: 'Vegetable rice', description: 'A simple family rice bowl with fresh vegetables', slot: 'lunch', image: '/approved-assets/meal-planner.webp', duration: 30, baseServings: 2, source: 'sample', instructions: [], ingredients: [{ name: 'Long grain rice', quantity: 0.5, unit: 'kg' }, { name: 'Fresh Tomatoes', quantity: 0.25, unit: 'kg' }, { name: 'Baby spinach', quantity: 100, unit: 'g' }] },
  { id: 'tomato-eggs', name: 'Tomato & eggs', description: 'A quick, filling breakfast or light supper', slot: 'breakfast', image: '/approved-assets/product-tomatoes.webp', duration: 15, baseServings: 2, source: 'sample', instructions: [], ingredients: [{ name: 'Farm eggs', quantity: 6, unit: 'each' }, { name: 'Fresh Tomatoes', quantity: 0.25, unit: 'kg' }, { name: 'White Bread', quantity: 400, unit: 'g' }] },
  { id: 'milk-oats', name: 'Milk & oats', description: 'A warm breakfast made from everyday staples', slot: 'breakfast', image: '/approved-assets/product-milk.webp', duration: 10, baseServings: 2, source: 'sample', instructions: [], ingredients: [{ name: 'Whole Milk', quantity: 0.5, unit: 'litre' }, { name: 'Rolled oats', quantity: 250, unit: 'g' }, { name: 'Bananas', quantity: 200, unit: 'g' }] },
  { id: 'greens-rice', name: 'Rice with greens', description: 'Rice served with a side of leafy greens', slot: 'dinner', image: '/approved-assets/meal-planner.webp', duration: 25, baseServings: 2, source: 'sample', instructions: [], ingredients: [{ name: 'Long grain rice', quantity: 0.5, unit: 'kg' }, { name: 'Baby spinach', quantity: 100, unit: 'g' }, { name: 'Fresh Tomatoes', quantity: 0.2, unit: 'kg' }] },
]

type MealInput = {
  meal_plan_id: string
  meal_date: string
  meal_slot: PlannedMealRecord['meal_slot']
  title: string
  servings: number
  ingredients: MealIngredient[]
}

type CheckoutResult = {
  checkout_session_id: string
  checkout_code: string
  merchant_order_count: number
  subtotal: number
  delivery_total: number
  total_amount: number
}

type BasketLine = {
  storeId: string
  storeName: string
  retailerName: string
  vertical: string
  deliveryEnabled: boolean
  pickupEnabled: boolean
  defaultDeliveryFee: number | null
  minimumOrderAmount: number | null
  product: Product
  quantity: number
  selectedOptionIds: string[]
  selectedOptions: Array<{ id: string; groupName: string; name: string; priceDelta: number }>
  unitPrice: number
}

type Props = {
  page: ShopperPage
  selectedStoreName?: string
  selectedStoreId?: string | null
  selectedDepartment?: string
  allProducts?: Product[]
  basketByStore?: Record<string,Record<string,number>>
  products: Product[]
  filteredProducts: Product[]
  categories: string[]
  category: string
  onCategory: (category: string) => void
  basket: Record<string, number>
  basketLines: BasketLine[]
  saved: string[]
  subtotal: number
  count: number
  budgetTarget: number
  budgetState: 'unset' | 'within' | 'close' | 'over'
  household: HouseholdProfile | null
  preferences: HouseholdPreferences | null
  plans: MealPlanRecord[]
  signedIn: boolean
  email: string
  shopperAnalyticsConsent: boolean
  onChangePage: (page: ShopperPage) => void
  onSelectStore: (storeId: string, vertical?: string) => void
  onSell: () => void
  onQuantity: (id: string, delta: number) => void
  onQuantityAtStore: (storeId: string, id: string, delta: number) => void
  onToggleSaved: (id: string, storeId?: string) => void
  onProduct: (id: string, storeId?: string) => void
  onEditHousehold: () => void
  onSignIn: () => void
  onSignOut: () => void
  onCreatePlan: (input: { title: string; start_date: string; end_date: string }) => Promise<MealPlanRecord>
  onSaveMeal: (input: MealInput) => Promise<void>
  onRemoveMeal: (mealId: string, planId: string) => Promise<void>
  onSaveProfile: (input: { display_name: string; preferred_language: 'en' | 'sw'; shopper_analytics_consent: boolean }) => Promise<void>
  onCreateCheckout: (input: {
    idempotencyKey: string
    entries: Array<{
      storeId: string
      fulfillmentType: 'delivery' | 'pickup'
      address: string
      phone: string
      instructions: string
    }>
  }) => Promise<CheckoutResult>
  onStartPayment: (input: {
    checkoutSessionId: string
    idempotencyKey: string
    paymentMethod: 'mobile_money' | 'card'
    phoneNumber: string
  }) => Promise<{ paymentUrl: string }>
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="workspace-heading"><div><span className="workspace-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

function stockLabel(product: Product): string {
  if (product.priceSource === 'sample') return 'Demonstration listing'
  const quantity = product.quantityAvailable
  if (product.availability === 'in_stock') return quantity === null || quantity === undefined ? 'Reported in stock' : 'Reported in stock · ' + quantity + ' available'
  if (product.availability === 'low_stock') return quantity === null || quantity === undefined ? 'Low stock reported' : 'Low stock · ' + quantity + ' available'
  if (product.availability === 'out_of_stock') return 'Out of stock reported'
  if (product.inventoryObservedAt) return 'Stock status unknown · last reported ' + new Date(product.inventoryObservedAt).toLocaleDateString()
  return 'Stock status unknown'
}

function ProductGrid({ products, basket, saved, onQuantity, onQuantityAtStore, basketByStore, currentStoreId, onToggleSaved, onProduct, department }: Pick<Props, 'products'|'basket'|'saved'|'onQuantity'|'onQuantityAtStore'|'onToggleSaved'|'onProduct'> & { basketByStore?: Record<string,Record<string,number>>; currentStoreId?: string | null; department: string }) {
  if (!products.length) return <div className="workspace-empty sb-department-empty"><Search size={28}/><b>No published products yet</b><span>This business has not published a priced catalogue for this store. Check back later or return to the marketplace to explore another business.</span></div>
  const variant = ['supermarket','grocery'].includes(department) ? 'grocery' : department
  return <div className={'workspace-product-grid sb-product-grid-' + variant}>
    {products.map(product => {
      const storeId = product.storeId ?? currentStoreId ?? '__sample__'
      const storeBasket = basketByStore?.[storeId] ?? (storeId === currentStoreId || storeId === '__sample__' ? basket : {})
      const quantity = storeBasket[product.id] ?? 0
      const changeQuantity = (delta: number) => product.storeId
        ? onQuantityAtStore(storeId, product.id, delta)
        : onQuantity(product.id, delta)
      return <article className={'workspace-product-card sb-product-card-' + variant} key={storeId + ':' + product.id}>
        <div className="workspace-product-image"><img src={product.image} alt={product.name} loading="lazy" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/products/fallback.svg' }}/><button aria-label={saved.includes(product.id) ? `Remove ${product.name} from saved items` : `Save ${product.name}`} aria-pressed={saved.includes(product.id)} onClick={() => onToggleSaved(product.id, storeId)} className={saved.includes(product.id) ? 'workspace-heart active' : 'workspace-heart'}><Heart size={17} fill={saved.includes(product.id) ? 'currentColor' : 'none'}/></button>{product.badge && <span className="workspace-product-badge">{product.badge}</span>}</div>
        <div className="workspace-product-copy">
          {variant === 'restaurant' && <span className="sb-card-context">FROM THE MENU</span>}
          {variant === 'fashion' && <span className="sb-card-context">THE COLLECTION</span>}
          {variant === 'electronics' && <span className="sb-card-context">DEVICE & TECH</span>}
          {variant === 'beauty' && <span className="sb-card-context">BEAUTY & CARE</span>}
          <button className="workspace-product-name" onClick={() => onProduct(product.id, storeId)}>{product.name}</button>
          <p>{product.detail}</p>
          {product.listingType==='prepared_meal'&&<span className="workspace-menu-item-label">Restaurant menu item</span>}
          {(product.optionGroups??[]).some(group=>group.options.some(option=>option.isAvailable))&&<span className="workspace-customise-label">Customise options</span>}
          <span className="workspace-unit-price">{product.unitPriceLabel || product.unit}</span>
          <span className={`workspace-stock-status ${product.availability ?? 'unknown'}`}>{stockLabel(product)}</span>
          <div className="workspace-product-bottom"><b>{money(product.price)}</b>{quantity ? <div className="workspace-stepper"><button aria-label={`Decrease ${product.name}`} onClick={() => changeQuantity(-1)}><Minus size={13}/></button><b>{quantity}</b><button aria-label={`Increase ${product.name}`} disabled={product.availability === 'out_of_stock' || (product.quantityAvailable !== null && product.quantityAvailable !== undefined && quantity >= product.quantityAvailable)} onClick={() => changeQuantity(1)}><Plus size={13}/></button></div> : <button className="workspace-add" disabled={product.availability === 'out_of_stock'} onClick={() => (product.optionGroups??[]).some(group=>group.options.some(option=>option.isAvailable)) ? onProduct(product.id, storeId) : changeQuantity(1)}>{product.availability === 'out_of_stock' ? 'Unavailable' : (product.optionGroups??[]).some(group=>group.options.some(option=>option.isAvailable)) ? 'Choose options' : 'Add'} <Plus size={13}/></button>}</div>
        </div>
      </article>
    })}
  </div>
}

const departmentExperience: Record<string, { label: string; title: string; description: string; eyebrow: string }> = {
  grocery: { label: 'Supermarkets', title: 'Shop fresh. Stock up well.', description: 'Browse everyday essentials from this connected supermarket. Product prices and availability come from the merchant catalogue.', eyebrow: 'SUPERMARKET EXPERIENCE' },
  supermarket: { label: 'Supermarkets', title: 'Shop fresh. Stock up well.', description: 'Browse everyday essentials from this connected supermarket. Product prices and availability come from the merchant catalogue.', eyebrow: 'SUPERMARKET EXPERIENCE' },
  restaurant: { label: 'Restaurants', title: 'Discover the menu.', description: 'Explore prepared meals and menu items from this restaurant. Each business manages its own menu and fulfilment.', eyebrow: 'RESTAURANT EXPERIENCE' },
  fashion: { label: 'Fashion', title: 'Find your next favourite.', description: 'Explore clothing, footwear and accessories from this connected fashion store.', eyebrow: 'FASHION EXPERIENCE' },
  electronics: { label: 'Electronics', title: 'Technology, ready to explore.', description: 'Browse devices, accessories and technology products from this connected business.', eyebrow: 'TECHNOLOGY EXPERIENCE' },
  beauty: { label: 'Beauty & care', title: 'Everyday care and more.', description: 'Explore beauty, skincare and personal care from this connected business.', eyebrow: 'BEAUTY & CARE EXPERIENCE' },
  home_living: { label: 'Home & living', title: 'Make more of your space.', description: 'Browse homeware, furniture and useful products for everyday living.', eyebrow: 'HOME & LIVING EXPERIENCE' },
  services: { label: 'Services', title: 'Find the service you need.', description: 'Explore services offered by this connected business.', eyebrow: 'SERVICES EXPERIENCE' },
};

export default function ShopperPages(props: Props) {
  const { page, products, basket, saved, subtotal, count, budgetTarget, budgetState, household, preferences, plans, signedIn, email } = props
  const [planTitle, setPlanTitle] = useState('My weekly meal plan')
  const [planDate, setPlanDate] = useState(localDate())
  const [planSlot, setPlanSlot] = useState<PlannedMealRecord['meal_slot']>('dinner')
  const [servings, setServings] = useState(household?.household_size ?? 2)
  const [merchantRecipes, setMerchantRecipes] = useState<Recipe[]>([])
  const [recipesLoading, setRecipesLoading] = useState(false)
  const [recipesError, setRecipesError] = useState('')
  const recipes = merchantRecipes.length ? merchantRecipes : sampleRecipes
  const [selectedRecipe, setSelectedRecipe] = useState(sampleRecipes[0].id)
  const [savingMeal, setSavingMeal] = useState(false)
  const [fulfilmentByStore, setFulfilmentByStore] = useState<Record<string,'delivery'|'pickup'>>({})
  const [checkoutAddress, setCheckoutAddress] = useState(household?.city ?? '')
  const [checkoutPhone, setCheckoutPhone] = useState('')
  const [checkoutInstructions, setCheckoutInstructions] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'mobile_money'|'card'>('mobile_money')
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutReceipt, setCheckoutReceipt] = useState<CheckoutResult | null>(null)
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string>(() => crypto.randomUUID())
  const [paymentSubmitting, setPaymentSubmitting] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = useState<string>(() => crypto.randomUUID())
  const [planMessage, setPlanMessage] = useState('')
  const [language, setLanguage] = useState<'en'|'sw'>('en')
  const [analyticsConsent, setAnalyticsConsent] = useState(props.shopperAnalyticsConsent)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [settingsBusy, setSettingsBusy] = useState(false)

  useEffect(() => { if (page === 'settings') setAnalyticsConsent(props.shopperAnalyticsConsent) }, [page, props.shopperAnalyticsConsent])

  useEffect(() => {
    const householdId = household?.id
    if (!householdId) {
      setCheckoutReceipt(null)
      setCheckoutIdempotencyKey(crypto.randomUUID())
      return
    }
    const keyStorageName = 'solo-basket:checkout-idempotency:v1:' + householdId
    const receiptStorageName = 'solo-basket:pending-checkout:v1:' + householdId
    let key = ''
    try {
      key = window.sessionStorage.getItem(keyStorageName) ?? ''
      if (!/^[0-9a-f-]{36}$/i.test(key)) {
        key = crypto.randomUUID()
        window.sessionStorage.setItem(keyStorageName, key)
      }
      const rawReceipt = window.sessionStorage.getItem(receiptStorageName)
      setCheckoutReceipt(rawReceipt ? JSON.parse(rawReceipt) as CheckoutResult : null)
    } catch {
      key = crypto.randomUUID()
      setCheckoutReceipt(null)
    }
    setCheckoutIdempotencyKey(key)
  }, [household?.id])

  useEffect(() => {
    const client = supabase
    if (page !== 'plan' || !client) return
    let cancelled = false
    setRecipesLoading(true)
    setRecipesError('')
    const loadPublishedRecipes = async () => {
      const { data, error } = await client
        .from('recipes')
        .select('id,title,description,meal_type,prep_minutes,cook_minutes,default_servings,instructions,image_urls,recipe_ingredients(ingredient_name,quantity,unit,product_id,is_optional)')
        .eq('status','published')
        .order('title')
        .limit(150)
      if (error) throw error
      if (cancelled) return
      const mapped: Recipe[] = (data ?? []).map(recipe => {
        const instructions = Array.isArray(recipe.instructions)
          ? recipe.instructions.filter((step): step is string => typeof step === 'string')
          : []
        const images = Array.isArray(recipe.image_urls)
          ? recipe.image_urls.filter((url): url is string => typeof url === 'string')
          : []
        return {
          id: recipe.id,
          name: recipe.title,
          description: recipe.description ?? 'Published recipe from a connected Solo Basket business.',
          slot: (['breakfast','lunch','dinner','snack'].includes(recipe.meal_type) ? recipe.meal_type : 'dinner') as PlannedMealRecord['meal_slot'],
          image: images.find(url => /^https:\/\//i.test(url)) ?? '/approved-assets/meal-planner.webp',
          duration: Number(recipe.prep_minutes ?? 0) + Number(recipe.cook_minutes ?? 0),
          baseServings: recipe.default_servings,
          source: 'merchant',
          instructions,
          ingredients: (recipe.recipe_ingredients ?? []).map(ingredient => ({
            name: ingredient.ingredient_name,
            quantity: Number(ingredient.quantity),
            unit: ingredient.unit,
            productId: ingredient.product_id ?? undefined,
            isOptional: ingredient.is_optional,
          })),
        }
      })
      setMerchantRecipes(mapped)
      if (mapped.length && !mapped.some(recipe => recipe.id === selectedRecipe)) setSelectedRecipe(mapped[0].id)
    }
    void loadPublishedRecipes().catch(error => {
      if (!cancelled) setRecipesError(error instanceof Error ? error.message : 'Could not load published recipes.')
    }).finally(() => {
      if (!cancelled) setRecipesLoading(false)
    })
    return () => { cancelled = true }
  }, [page])

  const savedProducts = (props.allProducts ?? products).filter(product => saved.includes(product.id))
  const basketProducts = products.filter(product => (basket[product.id] ?? 0) > 0)
  const remaining = budgetTarget - subtotal
  const progress = budgetTarget > 0 ? Math.min(100, subtotal / budgetTarget * 100) : 0
  const activePlan = plans.find(plan => plan.status !== 'archived' && plan.start_date <= planDate && plan.end_date >= planDate) ?? null
  const allMeals = useMemo(() => (activePlan?.planned_meals ?? []).map(meal => ({ ...meal, planTitle: activePlan?.title ?? '', planId: activePlan?.id ?? '' })).sort((a,b) => a.meal_date.localeCompare(b.meal_date)), [activePlan])
  const selectedMeal = recipes.find(recipe => recipe.id === selectedRecipe) ?? recipes[0] ?? sampleRecipes[0]

  const checkoutGroups = useMemo(() => {
    const groups = new Map<string, { storeId: string; storeName: string; retailerName: string; deliveryEnabled: boolean; pickupEnabled: boolean; defaultDeliveryFee: number | null; minimumOrderAmount: number | null; lines: typeof props.basketLines; subtotal: number }>()
    for (const line of props.basketLines) {
      const group = groups.get(line.storeId) ?? {
        storeId: line.storeId,
        storeName: line.storeName,
        retailerName: line.retailerName,
        vertical: line.vertical,
        deliveryEnabled: line.deliveryEnabled,
        pickupEnabled: line.pickupEnabled,
        defaultDeliveryFee: line.defaultDeliveryFee,
        minimumOrderAmount: line.minimumOrderAmount,
        lines: [] as typeof props.basketLines,
        subtotal: 0,
      }
      group.lines.push(line)
      group.subtotal += line.unitPrice * line.quantity
      groups.set(line.storeId,group)
    }
    return Array.from(groups.values())
  },[props.basketLines])

  useEffect(() => {
    setFulfilmentByStore(previous => {
      const next = { ...previous }
      let changed = false
      for (const group of checkoutGroups) {
        const current = next[group.storeId]
        const valid = current === 'delivery'
          ? group.deliveryEnabled && group.defaultDeliveryFee !== null
          : group.pickupEnabled
        if (!current || !valid) {
          next[group.storeId] = group.deliveryEnabled && group.defaultDeliveryFee !== null ? 'delivery' : 'pickup'
          changed = true
        }
      }
      return changed ? next : previous
    })
  },[checkoutGroups])
  const deliveryTotal = checkoutGroups.reduce((sum,group) =>
    sum + (fulfilmentByStore[group.storeId] === 'delivery' ? Number(group.defaultDeliveryFee ?? 0) : 0),0)
  const checkoutTotal = subtotal + deliveryTotal
  const checkoutMinimumsMet = checkoutGroups.every(group =>
    group.minimumOrderAmount === null || group.subtotal >= group.minimumOrderAmount)
  const checkoutOptionsValid = checkoutGroups.every(group =>
    (fulfilmentByStore[group.storeId] === 'delivery' && group.deliveryEnabled && group.defaultDeliveryFee !== null)
    || (fulfilmentByStore[group.storeId] === 'pickup' && group.pickupEnabled))
  const needsDeliveryAddress = checkoutGroups.some(group => fulfilmentByStore[group.storeId] === 'delivery')
  const checkoutIsSample = checkoutGroups.some(group => group.storeId === '__sample__' || group.lines.some(line => line.product.priceSource !== 'retailer'))

  const checkoutCanBeCreated =
    checkoutGroups.length > 0 &&
    !checkoutIsSample &&
    checkoutMinimumsMet &&
    checkoutOptionsValid &&
    (!needsDeliveryAddress || (checkoutAddress.trim().length >= 5 && checkoutPhone.trim().length >= 6)) &&
    !checkoutSubmitting &&
    !checkoutReceipt

  async function createCheckout() {
    if (!checkoutCanBeCreated) return
    setCheckoutSubmitting(true)
    setCheckoutError('')
    try {
      const result = await props.onCreateCheckout({
        idempotencyKey: checkoutIdempotencyKey,
        entries: checkoutGroups.map(group => ({
          storeId: group.storeId,
          fulfillmentType: fulfilmentByStore[group.storeId],
          address: checkoutAddress.trim(),
          phone: checkoutPhone.trim(),
          instructions: checkoutInstructions.trim(),
        })),
      })
      setCheckoutReceipt(result)
      try {
        if (household?.id) window.sessionStorage.setItem('solo-basket:pending-checkout:v1:' + household.id, JSON.stringify(result))
      } catch {}
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'We could not create your checkout. Your basket has been kept safe. Please try again.')
    } finally {
      setCheckoutSubmitting(false)
    }
  }

  async function startPayment() {
    if (!checkoutReceipt || paymentSubmitting) return
    if (paymentMethod === 'mobile_money' && checkoutPhone.trim().length < 6) {
      setPaymentError('Enter a mobile-money phone number to continue.')
      return
    }
    setPaymentSubmitting(true)
    setPaymentError('')
    try {
      const result = await props.onStartPayment({
        checkoutSessionId: checkoutReceipt.checkout_session_id,
        idempotencyKey: paymentIdempotencyKey,
        paymentMethod,
        phoneNumber: checkoutPhone.trim(),
      })
      if (!result.paymentUrl || !result.paymentUrl.startsWith('https://')) {
        throw new Error('The payment provider did not return a secure hosted checkout URL.')
      }
      window.location.assign(result.paymentUrl)
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'The secure payment session could not be started. Your unpaid checkout remains saved.')
      // A new key allows retry only after a definitive failed attempt. An
      // uncertain provider attempt is still blocked server-side while pending.
      setPaymentIdempotencyKey(crypto.randomUUID())
      setPaymentSubmitting(false)
    }
  }

  if (page === 'marketplace') return <ShopperMarketplace onSelectStore={props.onSelectStore} onSell={props.onSell}/>
  if (page === 'orders') return <ShopperOrders householdId={household?.id} signedIn={signedIn} onSignIn={props.onSignIn}/>

  async function addMealToPlan() {
    setSavingMeal(true)
    setPlanMessage('')
    try {
      let plan = activePlan
      if (!plan) {
        plan = await props.onCreatePlan({ title: planTitle.trim() || 'My weekly meal plan', start_date: planDate, end_date: shiftDate(planDate, 6) })
      }
      await props.onSaveMeal({
        meal_plan_id: plan.id,
        meal_date: planDate,
        meal_slot: planSlot,
        title: selectedMeal.name,
        servings,
        ingredients: selectedMeal.ingredients.map(ingredient => ({ name: ingredient.name, quantity: ingredient.quantity * servings / Math.max(1, selectedMeal.baseServings), unit: ingredient.unit, ...(ingredient.productId ? { product_id: ingredient.productId } : {}), ...(ingredient.isOptional ? { is_optional: true } : {}) })),
      })
      setPlanMessage(`${selectedMeal.name} added to ${plan.title}.`)
    } catch (error) {
      setPlanMessage(error instanceof Error ? error.message : 'Could not save this meal.')
    } finally {
      setSavingMeal(false)
    }
  }

  async function removeMeal(meal: PlannedMealRecord) {
    try {
      await props.onRemoveMeal(meal.id, meal.meal_plan_id)
      setPlanMessage('Meal removed from your plan.')
    } catch (error) {
      setPlanMessage(error instanceof Error ? error.message : 'Could not remove this meal.')
    }
  }

  function addPlanIngredientsToBasket() {
    const requirements = new Map<string, { product: Product; amount: MeasuredAmount }>()
    const unmatched = new Set<string>()
    const normaliseIngredient = (value: string) => value
      .normalize('NFKD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()

    for (const meal of allMeals) {
      for (const ingredient of meal.ingredients) {
        if (ingredient.is_optional) continue

        // A prepared restaurant meal is not a grocery ingredient.
        const groceryProducts = products.filter(item =>
          item.listingType !== 'prepared_meal' &&
          item.availability !== 'out_of_stock'
        )
        let product: Product | undefined

        if (ingredient.product_id) {
          product = groceryProducts.find(item => item.productId === ingredient.product_id)
        } else {
          // Only use an exact, unique name match. Partial matches can silently
          // select the wrong brand, variant, or ingredient.
          const wanted = normaliseIngredient(ingredient.name)
          const exactMatches = groceryProducts.filter(item => normaliseIngredient(item.name) === wanted)
          if (exactMatches.length === 1) product = exactMatches[0]
        }

        if (!product) {
          unmatched.add(ingredient.name)
          continue
        }

        const amount = measureAmount(ingredient.quantity, ingredient.unit, product.name)
        const pack = productPackAmount(product)
        if (!amount || !pack || amount.family !== pack.family) {
          unmatched.add(ingredient.name)
          continue
        }

        const existing = requirements.get(product.id)
        requirements.set(product.id, {
          product,
          amount: { value: (existing?.amount.value ?? 0) + amount.value, family: amount.family },
        })
      }
    }

    const packTotals = Array.from(requirements.values()).map(row => ({
      product: row.product,
      packs: packsForRequirement(row.product, row.amount),
    })).filter((row): row is { product: Product; packs: number } => row.packs !== null)

    if (!packTotals.length) {
      setPlanMessage('No ingredients could be matched confidently to available grocery products and pack sizes. Review the ingredient list or connect the correct products in the merchant catalogue.')
      return
    }

    for (const row of packTotals) props.onQuantity(row.product.id, row.packs)
    const unmatchedText = unmatched.size
      ? ` ${unmatched.size} ingredient(s) were not matched automatically and need manual review.`
      : ''
    setPlanMessage(`Added ${packTotals.length} matched grocery product line(s) from ${allMeals.length} meal(s), rounding up to whole packs. Review quantities and unmatched ingredients before checkout.${unmatchedText}`)
    props.onChangePage('basket')
  }  if (page === 'shop') {
    const department = departmentExperience[props.selectedDepartment ?? 'grocery'] ?? departmentExperience.grocery
    const title = props.selectedStoreName ? props.selectedStoreName : department.title
    const description = props.selectedStoreName
      ? department.description
      : 'Choose a connected business from the marketplace to see its catalogue.'
    return <section className={'shopper-workspace sb-department-workspace sb-department-' + (props.selectedDepartment ?? 'grocery')}>
      <div className="sb-department-intro">
        <div className="sb-department-intro-copy">
          <button className="sb-back-marketplace" onClick={() => props.onChangePage('marketplace')}><ArrowLeft size={14}/> Back to marketplace</button>
          <span className="workspace-eyebrow">{department.eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="sb-department-meta"><span><ShoppingBasket size={14}/> Shared Solo Basket checkout</span><span><Store size={14}/> Merchant-specific catalogue</span></div>
        </div>
        <div className="sb-department-intro-aside">
          <div className="sb-department-icon"><ShoppingBasket size={24}/></div>
          <span>ONE CONNECTED EXPERIENCE</span>
          <b>One basket.<br/>One checkout.</b>
          <small>Your selected business keeps its own prices, stock and fulfilment settings.</small>
        </div>
      </div>
      <div className="sb-department-toolbar">
        <div><span className="workspace-eyebrow">{department.eyebrow}</span><h2>{props.selectedDepartment === 'restaurant' ? 'Explore the menu' : props.selectedDepartment === 'fashion' ? 'Explore the collection' : props.selectedDepartment === 'electronics' ? 'Explore technology' : props.selectedDepartment === 'beauty' ? 'Explore beauty & care' : props.selectedDepartment === 'home_living' ? 'Explore home & living' : props.selectedDepartment === 'services' ? 'Explore services' : 'Explore products'}</h2></div>
        <div className="sb-department-actions">
          {(props.selectedDepartment === 'grocery' || props.selectedDepartment === 'supermarket') && <button className="workspace-light-button" onClick={() => props.onChangePage('plan')}><CalendarDays size={15}/> Meal planner</button>}
          <button className="workspace-outline-button" onClick={() => props.onChangePage('basket')}><ShoppingBasket size={16}/> Basket · {count}</button>
        </div>
      </div>
      <div className="workspace-filter-row">{props.categories.map(option => <button key={option} onClick={() => props.onCategory(option)} className={props.category===option?'workspace-filter-chip active':'workspace-filter-chip'}>{option}</button>)}</div>
      <ProductGrid products={props.filteredProducts} basket={basket} saved={saved} onQuantity={props.onQuantity} onQuantityAtStore={props.onQuantityAtStore} basketByStore={props.basketByStore} currentStoreId={props.selectedStoreId} onToggleSaved={props.onToggleSaved} onProduct={props.onProduct} department={props.selectedDepartment ?? 'grocery'}/>
    </section>
  }

  if (page === 'plan') {
    return <section className="shopper-workspace">
      <PageHeading eyebrow="SOLO BASKET PLANNING" title="Plan meals. Shop with purpose." description="Create a weekly meal plan, combine ingredients and send matched products to your basket." action={<div className="workspace-plan-week"><CalendarDays size={16}/> 7-day planner</div>}/>
      <div className="workspace-plan-grid">
        <div className="workspace-plan-builder">
          <div className="workspace-plan-card-head"><span className="workspace-kicker">BUILD YOUR WEEK</span><span className="workspace-plan-icon"><ChefHat size={20}/></span></div>
          <label className="workspace-field">Plan name<input value={planTitle} onChange={event => setPlanTitle(event.target.value)} maxLength={70}/></label>
          <div className="workspace-plan-fields"><label className="workspace-field">Meal date<input type="date" value={planDate} onChange={event => setPlanDate(event.target.value)}/></label><label className="workspace-field">Meal type<select value={planSlot} onChange={event => setPlanSlot(event.target.value as PlannedMealRecord['meal_slot'])}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></label></div>
          <label className="workspace-field">How many people?<select value={servings} onChange={event => setServings(Number(event.target.value))}>{Array.from({length:12},(_,index)=>index+1).map(size=><option value={size} key={size}>{size} {size===1?'person':'people'}</option>)}</select></label>
          <div className="workspace-recipe-label">Choose a starting meal</div>
          {recipesLoading && <p className="workspace-feedback" role="status">Loading published merchant recipes…</p>}
          {recipesError && <p className="workspace-feedback" role="status">Published recipes could not be loaded: {recipesError}</p>}
          {!merchantRecipes.length && !recipesLoading && <p className="workspace-subnote">These are demonstration recipes for planning practice. Connected businesses’ published recipes will appear here when available.</p>}
          <div className="workspace-recipe-picker">{recipes.map(recipe=><button key={recipe.id} onClick={() => {setSelectedRecipe(recipe.id);setPlanSlot(recipe.slot)}} className={selectedRecipe===recipe.id?'workspace-recipe-option selected':'workspace-recipe-option'}><img src={recipe.image} alt="" loading="lazy"/><span><b>{recipe.name}</b><small><Clock3 size={12}/> {recipe.duration>0?recipe.duration+' min':'Preparation time not supplied'} · {recipe.slot}</small><small className="workspace-recipe-description">{recipe.description}</small><small className="workspace-recipe-description">{recipe.source==='merchant'?'Published by a connected business':'Demonstration recipe'}</small></span>{selectedRecipe===recipe.id?<Check size={17}/>:<ChevronRight size={16}/>}</button>)}</div>
          <div className="workspace-selected-ingredients"><b>Ingredients in this meal · {selectedMeal.baseServings} base servings</b>{selectedMeal.ingredients.map(item=><div key={item.name}><span>{item.name}{item.isOptional?' · optional':''}</span><small>{item.quantity} {item.unit}</small></div>)}</div>
          {selectedMeal.instructions.length>0 && <div className="workspace-selected-ingredients"><b>Cooking instructions</b>{selectedMeal.instructions.map((instruction,index)=><div key={index}><span>{index+1}. {instruction}</span></div>)}</div>}
          <button className="workspace-primary-button" disabled={savingMeal} onClick={addMealToPlan}>{savingMeal?'Saving meal…':signedIn?'Add meal to my plan':'Add to this browser plan'} <ArrowRight size={16}/></button>
          {!signedIn&&<p className="workspace-subnote">Your guest plan stays in this browser. Sign in to save meal plans to your household account.</p>}
          {planMessage&&<p className="workspace-feedback" role="status">{planMessage}</p>}
        </div>
        <div className="workspace-plan-schedule">
          <div className="workspace-plan-card-head"><div><span className="workspace-kicker">YOUR SCHEDULE</span><h2>{activePlan?.title || 'Your meal week'}</h2></div><span className="workspace-meal-count">{allMeals.length} meals</span></div>
          {allMeals.length ? <div className="workspace-scheduled-meals">{allMeals.map(meal=><article key={meal.id} className="workspace-scheduled-meal"><div className="workspace-meal-day"><b>{new Date(meal.meal_date+'T12:00:00').toLocaleDateString('en-TZ',{weekday:'short'})}</b><span>{new Date(meal.meal_date+'T12:00:00').toLocaleDateString('en-TZ',{day:'numeric',month:'short'})}</span></div><div className="workspace-meal-description"><b>{meal.title}</b><small>{meal.meal_slot} · {meal.servings} servings</small><span>{meal.ingredients.map(item=>item.name).join(' · ')}</span></div><button aria-label={`Remove ${meal.title}`} onClick={() => removeMeal(meal)}><Trash2 size={15}/></button></article>)}</div> : <div className="workspace-empty"><CalendarDays size={30}/><b>Your week is still open</b><span>Add a meal from the planner to start building a consolidated shopping list.</span></div>}
          <div className="workspace-plan-actions"><button className="workspace-primary-button" disabled={!allMeals.length} onClick={addPlanIngredientsToBasket}><ShoppingBasket size={16}/> Build basket from this plan</button><button className="workspace-light-button" onClick={() => props.onChangePage('shop')}>Browse all groceries</button></div>
        </div>
      </div>
    </section>
  }

  if (page === 'checkout') {
    if (!signedIn) return <section className="shopper-workspace checkout-workspace">
      <PageHeading eyebrow="SECURE CHECKOUT" title="Your checkout is ready to review" description="Sign in to connect this checkout to your household account." action={<button className="workspace-light-button" onClick={() => props.onChangePage('basket')}><ArrowLeft size={15}/> Back to basket</button>}/>
      <div className="checkout-empty"><ShoppingBasket size={32}/><b>Sign in to continue</b><span>Your order and delivery details will be linked to your household account.</span><button className="workspace-primary-button" onClick={props.onSignIn}>Sign in or create account <ArrowRight size={15}/></button></div>
    </section>
    return <section className="shopper-workspace checkout-workspace">
      <PageHeading eyebrow="ONE SECURE CHECKOUT" title="Review your order" description="Choose fulfilment for each merchant. You will have one payment step for the combined total, with a separate order sent to each business." action={<button className="workspace-light-button" onClick={() => props.onChangePage('basket')}><ArrowLeft size={15}/> Edit basket</button>}/>
      {checkoutIsSample && <div className="checkout-alert"><b>Sample basket</b><span>This basket contains demonstration catalogue items. Replace them with published merchant products before a real checkout can be created.</span></div>}
      <div className="checkout-layout">
        <div className="checkout-main-column">
          <section className="checkout-panel">
            <header><span>01</span><div><h2>Fulfilment by business</h2><p>Each selected business manages its own delivery and collection options.</p></div></header>
            {checkoutGroups.map(group=><article className="checkout-merchant" key={group.storeId}>
              <div className="checkout-merchant-heading"><div><small>{group.retailerName}</small><b>{group.storeName}</b></div><span>{group.lines.length} item{group.lines.length===1?'':'s'}</span></div>
              <div className="checkout-merchant-lines">{group.lines.map(line=><div key={line.product.id}><span>{line.quantity} × {line.product.name}{line.selectedOptions.length ? ' · '+line.selectedOptions.map(option=>option.name).join(', ') : ''}</span><b>{money(line.unitPrice*line.quantity)}</b></div>)}</div>
              <div className="checkout-fulfilment-choice">
                <label className={group.deliveryEnabled && group.defaultDeliveryFee!==null?'':'disabled'}>
                  <input type="radio" name={'fulfilment-'+group.storeId} checked={fulfilmentByStore[group.storeId]==='delivery'} disabled={!group.deliveryEnabled||group.defaultDeliveryFee===null} onChange={() => setFulfilmentByStore(old=>({...old,[group.storeId]:'delivery'}))}/>
                  <span><Truck size={16}/><b>Home delivery</b><small>{group.deliveryEnabled ? group.defaultDeliveryFee===null?'Delivery fee not configured':money(group.defaultDeliveryFee) : 'Not enabled by this business'}</small></span>
                </label>
                <label className={group.pickupEnabled?'':'disabled'}>
                  <input type="radio" name={'fulfilment-'+group.storeId} checked={fulfilmentByStore[group.storeId]==='pickup'} disabled={!group.pickupEnabled} onChange={() => setFulfilmentByStore(old=>({...old,[group.storeId]:'pickup'}))}/>
                  <span><MapPin size={16}/><b>Store pickup</b><small>{group.pickupEnabled?'Collect from this location':'Not available'}</small></span>
                </label>
              </div>
              {group.minimumOrderAmount!==null&&group.subtotal<group.minimumOrderAmount&&<p className="checkout-warning">This store requires at least {money(group.minimumOrderAmount)}. Add {money(group.minimumOrderAmount-group.subtotal)} to continue.</p>}
            </article>)}
            {!checkoutGroups.length && <div className="checkout-empty"><ShoppingBasket size={27}/><b>Your basket is empty</b><button onClick={()=>props.onChangePage('marketplace')}>Explore businesses <ArrowRight size={14}/></button></div>}
          </section>
          {needsDeliveryAddress && <section className="checkout-panel">
            <header><span>02</span><div><h2>Delivery details</h2><p>This address will be shared with the merchants fulfilling delivery orders.</p></div></header>
            <div className="checkout-address-form">
              <label>Delivery address<input value={checkoutAddress} onChange={event=>setCheckoutAddress(event.target.value)} placeholder="Street, building, neighbourhood and city"/></label>
              <label>Contact phone<input value={checkoutPhone} onChange={event=>setCheckoutPhone(event.target.value)} placeholder="+255…"/></label>
              <label>Delivery instructions (optional)<textarea value={checkoutInstructions} onChange={event=>setCheckoutInstructions(event.target.value)} rows={3} placeholder="Gate details, floor, landmark or other delivery instructions"/></label>
            </div>
          </section>}
          <section className="checkout-panel">
            <header><span>{needsDeliveryAddress?'03':'02'}</span><div><h2>Payment method</h2><p>Choose how to complete your checkout using the payment provider.</p></div></header>
            <div className="checkout-payment-options">
              <label className={paymentMethod==='mobile_money'?'selected':''}><input type="radio" name="payment-method" checked={paymentMethod==='mobile_money'} onChange={()=>setPaymentMethod('mobile_money')}/><span><Wallet size={18}/><b>Mobile money</b><small>M-Pesa and supported mobile wallets</small></span></label>
              <label className={paymentMethod==='card'?'selected':''}><input type="radio" name="payment-method" checked={paymentMethod==='card'} onChange={()=>setPaymentMethod('card')}/><span><CreditCard size={18}/><b>Card</b><small>Visa and supported bank cards</small></span></label>
            </div>
            {!needsDeliveryAddress && paymentMethod === 'mobile_money' && <div className="checkout-address-form checkout-payment-phone"><label>Mobile-money phone<input value={checkoutPhone} onChange={event=>setCheckoutPhone(event.target.value)} placeholder="+255…"/></label></div>}
            <div className="checkout-payment-notice"><ShieldCheck size={17}/><span>Solo Basket never asks for your card PIN or mobile-money PIN. Payment is completed on the provider’s secure hosted page.</span></div>
          </section>
        </div>
        <aside className="checkout-summary">
          <span className="workspace-kicker">ORDER SUMMARY</span><h2>{count} items · {checkoutGroups.length} businesses</h2>
          {checkoutGroups.map(group=><div className="checkout-summary-row" key={group.storeId}><span>{group.retailerName}</span><b>{money(group.subtotal)}</b></div>)}
          <div className="checkout-summary-row"><span>Products subtotal</span><b>{money(subtotal)}</b></div>
          <div className="checkout-summary-row"><span>Delivery total</span><b>{money(deliveryTotal)}</b></div>
          <div className="checkout-summary-total"><span>Total</span><b>{money(checkoutTotal)}</b></div>
          <button className="workspace-primary-button" disabled={!checkoutCanBeCreated} onClick={() => void createCheckout()}>{checkoutSubmitting ? 'Creating checkout…' : checkoutReceipt ? 'Checkout created · awaiting payment' : 'Create checkout · '+money(checkoutTotal)} <ArrowRight size={16}/></button>
          {checkoutError && <div className="checkout-alert" role="alert"><b>Checkout was not created</b><span>{checkoutError}</span></div>}
          {paymentError && <div className="checkout-alert" role="alert"><b>Payment could not start</b><span>{paymentError}</span></div>}
          {checkoutReceipt && <button className="workspace-primary-button" disabled={paymentSubmitting} onClick={() => void startPayment()}>{paymentSubmitting ? 'Opening secure payment…' : 'Continue to secure payment · '+money(checkoutReceipt.total_amount)} <ArrowRight size={16}/></button>}
          {checkoutReceipt ? <div className="checkout-created" role="status"><div className="checkout-created-icon"><Check size={17}/></div><div><b>Checkout {checkoutReceipt.checkout_code} created</b><span>{checkoutReceipt.merchant_order_count} merchant order{checkoutReceipt.merchant_order_count===1?'':'s'} are saved and awaiting verified payment.</span><small>Orders remain unpaid until the payment provider verifies the transaction. Merchants cannot accept them as paid yet.</small></div></div> : <div className="checkout-provider-pending"><Clock3 size={16}/><span><b>Payment step</b><small>After checkout creation, you will continue to the provider’s secure hosted payment page. The provider must be configured and every merchant settlement destination verified.</small></span></div>}
          {!checkoutMinimumsMet && <p className="checkout-warning">One or more merchant minimums have not been reached.</p>}
          {!checkoutOptionsValid && <p className="checkout-warning">Select an available fulfilment option for every business.</p>}
          {needsDeliveryAddress && (!checkoutAddress.trim() || !checkoutPhone.trim()) && <p className="checkout-warning">Add a delivery address and contact phone to finish the review.</p>}
          <button className="workspace-light-button" onClick={()=>props.onChangePage('basket')}>Return to basket</button>
        </aside>
      </div>
    </section>
  }
  if (page === 'basket') {
    const merchantGroups = Array.from(props.basketLines.reduce((groups,line) => {
      const current = groups.get(line.storeId) ?? {
        storeId: line.storeId,
        storeName: line.storeName,
        retailerName: line.retailerName,
        vertical: line.vertical,
        deliveryEnabled: line.deliveryEnabled,
        pickupEnabled: line.pickupEnabled,
        defaultDeliveryFee: line.defaultDeliveryFee,
        minimumOrderAmount: line.minimumOrderAmount,
        lines: [] as typeof props.basketLines,
        subtotal: 0,
      }
      current.lines.push(line)
      current.subtotal += line.unitPrice * line.quantity
      groups.set(line.storeId,current)
      return groups
    },new Map<string,{storeId:string;storeName:string;retailerName:string;vertical:string;deliveryEnabled:boolean;pickupEnabled:boolean;defaultDeliveryFee:number|null;minimumOrderAmount:number|null;lines:typeof props.basketLines;subtotal:number}>()).values())

    return <section className="shopper-workspace">
      <PageHeading eyebrow="YOUR MULTI-STORE BASKET" title="One basket. Connected businesses." description="Keep shopping across different merchants. Each store keeps its own items, prices and fulfilment rules, ready for one checkout session." action={<button className="workspace-outline-button" onClick={() => props.onChangePage('marketplace')}><ArrowLeft size={15}/> Find more businesses</button>}/>
      {merchantGroups.length ? <div className="workspace-basket-layout">
        <div className="workspace-basket-list">
          {merchantGroups.map(group=><section className="workspace-basket-merchant" key={group.storeId}>
            <header><div><span className="workspace-kicker">{group.retailerName}</span><h2>{group.storeName}</h2><small>{group.lines.length} item{group.lines.length===1?'':'s'} from this location</small></div><button className="workspace-light-button" onClick={()=>props.onSelectStore(group.storeId,group.vertical)}>Shop this store <ArrowRight size={14}/></button></header>
            <div className="workspace-basket-merchant-items">
              {group.lines.map(line=><article className="workspace-basket-item" key={group.storeId+'-'+line.product.id}>
                <img src={line.product.image} alt={line.product.name} loading="lazy"/>
                <div className="workspace-basket-detail"><b>{line.product.name}</b><span>{line.product.detail}</span>{line.selectedOptions.length>0&&<small>Options: {line.selectedOptions.map(option=>option.name).join(', ')}</small>}<small>{money(line.unitPrice)} / {line.product.unit}</small></div>
                <div className="workspace-stepper"><button onClick={()=>props.onQuantityAtStore(group.storeId,line.product.id,-1)} aria-label={'Remove one '+line.product.name}><Minus size={13}/></button><b>{line.quantity}</b><button onClick={()=>props.onQuantityAtStore(group.storeId,line.product.id,1)} aria-label={'Add one '+line.product.name}><Plus size={13}/></button></div>
                <strong>{money(line.unitPrice*line.quantity)}</strong>
                <button className="workspace-remove" onClick={()=>props.onQuantityAtStore(group.storeId,line.product.id,-line.quantity)} aria-label={'Remove '+line.product.name}><Trash2 size={16}/></button>
              </article>)}
            </div>
            <footer><span>Store subtotal</span><b>{money(group.subtotal)}</b></footer>
            <div className="workspace-store-fulfilment">
              {group.deliveryEnabled?<span><Truck size={14}/> Delivery available {group.defaultDeliveryFee!==null?'· '+money(group.defaultDeliveryFee):'· Fee to be confirmed'}</span>:<span><Truck size={14}/> Delivery not enabled by this store</span>}
              {group.pickupEnabled?<span><MapPin size={14}/> Store pickup available</span>:null}
              {group.minimumOrderAmount!==null&&group.subtotal<group.minimumOrderAmount?<small>Minimum order {money(group.minimumOrderAmount)} · Add {money(group.minimumOrderAmount-group.subtotal)} more</small>:null}
            </div>
          </section>)}
        </div>
        <aside className="workspace-basket-summary"><span className="workspace-kicker">UNIFIED BASKET SUMMARY</span><h2>{count} {count===1?'item':'items'} across {merchantGroups.length} {merchantGroups.length===1?'store':'stores'}</h2>
          {merchantGroups.map(group=><div className="workspace-total-row" key={group.storeId}><span>{group.retailerName}</span><b>{money(group.subtotal)}</b></div>)}
          <div className="workspace-total-row total"><span>Products subtotal</span><b>{money(subtotal)}</b></div>
          <div className="workspace-checkout-honesty"><b>One checkout session is being prepared</b><span>Each merchant receives its own order. Delivery fees, final availability and payment totals must be confirmed by the connected businesses and payment provider.</span></div>
          <button className="workspace-primary-button" onClick={() => props.onChangePage('checkout')}>Review checkout <ArrowRight size={15}/></button>
          <p className="workspace-subnote">No payment is taken and no order is submitted from this screen yet.</p>
          {budgetTarget>0?<div className={`workspace-budget-card ${budgetState}`}><div className="workspace-budget-heading"><span>Household budget</span><b>{Math.round(progress)}%</b></div><div className="workspace-budget-track"><span style={{width:`${progress}%`}}/></div><div className="workspace-budget-values"><span>Spent {money(subtotal)}</span><b>{remaining<0?money(Math.abs(remaining))+' over':money(Math.max(0,remaining))+' left'}</b></div></div>:<button className="workspace-light-button" onClick={props.onEditHousehold}>Set a household budget</button>}
        </aside>
      </div> : <div className="workspace-empty"><ShoppingBasket size={32}/><b>Your basket is empty</b><span>Add products from any connected business. Each store will keep its own fulfilment and price details.</span><button className="workspace-primary-button" onClick={() => props.onChangePage('marketplace')}>Explore the marketplace <ArrowRight size={15}/></button></div>}
    </section>
  }

  if (page === 'saved') {
    return <section className="shopper-workspace">
      <PageHeading eyebrow="YOUR COLLECTION" title="Saved for later" description="Keep products from every connected business in one place." action={<button className="workspace-outline-button" onClick={() => props.onChangePage('marketplace')}><Search size={16}/> Discover businesses</button>}/>
      {savedProducts.length?<ProductGrid products={savedProducts} basket={basket} basketByStore={props.basketByStore} currentStoreId={props.selectedStoreId} saved={saved} onQuantity={props.onQuantity} onQuantityAtStore={props.onQuantityAtStore} onToggleSaved={props.onToggleSaved} onProduct={props.onProduct} department="grocery"/>:<div className="workspace-empty saved-empty"><Bookmark size={32}/><b>Your saved list is waiting</b><span>Tap the heart on products you want to keep close. They will appear here.</span><button className="workspace-primary-button" onClick={() => props.onChangePage('marketplace')}>Find businesses <ArrowRight size={15}/></button></div>}
    </section>
  }

  if (page === 'account') {
    return <section className="shopper-workspace">
      <PageHeading eyebrow="YOUR HOUSEHOLD" title="Your account and household" description="Keep your household details and shopping preferences up to date."/>
      <div className="workspace-account-grid">
        <article className="workspace-account-card workspace-account-main"><div className="workspace-profile-avatar"><CircleUserRound size={30}/></div><span className="workspace-kicker">SIGNED {signedIn?'IN':'OUT'}</span><h2>{household?.display_name || (signedIn ? 'Your Solo Basket account' : 'Shop as a guest')}</h2><p>{signedIn ? email : 'You can browse and build a basket without an account. Sign in to save household information and meal plans across devices.'}</p>{signedIn?<><div className="workspace-info-row"><span>Household size</span><b>{household?.household_size ?? 'Not set'} {household?.household_size===1?'person':'people'}</b></div><div className="workspace-info-row"><span>Location</span><b>{[household?.city,household?.region].filter(Boolean).join(', ') || 'Not set'}</b></div><button className="workspace-primary-button" onClick={props.onEditHousehold}>Edit household details <ArrowRight size={15}/></button><button className="workspace-danger-button" onClick={props.onSignOut}><LogOut size={15}/> Sign out</button></>:<button className="workspace-primary-button" onClick={props.onSignIn}>Sign in or create account <ArrowRight size={15}/></button>}</article>
        <article className="workspace-account-card"><span className="workspace-kicker">SHOPPING PREFERENCES</span><h2>Your household profile</h2><div className="workspace-info-row"><span>Weekly budget</span><b>{preferences?.budget_target ? money(preferences.budget_target) : 'Not set'}</b></div><div className="workspace-info-row"><span>Food preferences</span><b>{preferences?.dietary_preferences?.length ? preferences.dietary_preferences.join(', ') : 'Not set'}</b></div><p>Household preferences can guide planning and basket review. Product filters will only use dietary tags when retailer data provides them.</p><button className="workspace-light-button" onClick={props.onEditHousehold}>Manage preferences</button><button className="workspace-light-button" onClick={() => props.onChangePage('settings')}><Settings size={15}/> More account settings</button></article>
      </div>
    </section>
  }

  if (page === 'insights') {
    const categories = Array.from(new Set(basketProducts.map(product=>product.category))).map(category => ({ category, value: basketProducts.filter(product=>product.category===category).reduce((sum,product)=>sum+product.price*basket[product.id],0) }))
    return <section className="shopper-workspace">
      <PageHeading eyebrow="YOUR SHOPPING SNAPSHOT" title="See where your basket stands" description="A simple view of your current basket and budget. We only show information that is available from your saved data."/>
      <div className="workspace-insight-metrics"><article><span>Basket total</span><b>{money(subtotal)}</b><small>{count} items selected</small></article><article><span>Saved products</span><b>{saved.length}</b><small>Items in your favourites</small></article><article><span>Household size</span><b>{household?.household_size ?? '—'}</b><small>{household?.display_name || 'Household not set up'}</small></article><article><span>Budget remaining</span><b>{budgetTarget?money(Math.max(0,remaining)):'—'}</b><small>{budgetTarget?budgetState==='over'?'Currently over budget':'Against your household target':'Set a budget to track spending'}</small></article></div>
      <div className="workspace-insight-card"><span className="workspace-kicker">BASKET BY CATEGORY</span><h2>Your current product mix</h2>{categories.length?categories.map(item=><div className="workspace-category-metric" key={item.category}><span>{item.category}</span><div><i style={{width:`${subtotal?item.value/subtotal*100:0}%`}}/></div><b>{money(item.value)}</b></div>):<div className="workspace-empty"><Wallet size={28}/><b>No basket activity yet</b><span>Add some groceries to see your category mix.</span></div>}</div>
      <p className="workspace-subnote">These are current basket calculations, not behavioural analytics or retailer market insights.</p>
    </section>
  }

  if (page === 'settings') {
    return <section className="shopper-workspace">
      <PageHeading eyebrow="PREFERENCES & ACCESS" title="Settings" description="Manage how Solo Basket supports your household and account."/>
      <div className="workspace-settings-layout"><article className="workspace-account-card"><span className="workspace-kicker">HOUSEHOLD & BUDGET</span><h2>Shopping preferences</h2><p>Update household size, city, weekly budget, dietary preferences and excluded ingredients in one place.</p><button className="workspace-primary-button" onClick={props.onEditHousehold}>Open household settings <ArrowRight size={15}/></button></article><article className="workspace-account-card"><span className="workspace-kicker">LANGUAGE</span><h2>Preferred language</h2><p>Choose the language you would like to use. More translated product labels will follow as the catalogue expands.</p><label className="workspace-field">Language<select value={language} onChange={event=>setLanguage(event.target.value as 'en'|'sw')}><option value="en">English</option><option value="sw">Kiswahili</option></select></label><button className="workspace-primary-button" disabled={!signedIn||settingsBusy} onClick={async()=>{setSettingsBusy(true);setSettingsMessage('');try{await props.onSaveProfile({display_name:household?.display_name||email.split('@')[0]||'Shopper',preferred_language:language,shopper_analytics_consent:analyticsConsent});setSettingsMessage('Language preference saved to your profile.')}catch(error){setSettingsMessage(error instanceof Error?error.message:'Could not save your settings.')}finally{setSettingsBusy(false)}}}>{settingsBusy?'Saving…':'Save language preference'}</button>{!signedIn&&<p className="workspace-subnote">Sign in to save language settings to your account.</p>}{settingsMessage&&<p className="workspace-feedback" role="status">{settingsMessage}</p>}</article><article className="workspace-account-card"><span className="workspace-kicker">PRIVACY & TRUST</span><h2>Your shopping data</h2><p>Household settings and baskets are private to your account. You can choose whether pseudonymous shopping activity is included in aggregated retailer demand insights. Your choice is optional and can be changed at any time.</p><label className="workspace-consent-toggle"><input type="checkbox" checked={analyticsConsent} onChange={event=>setAnalyticsConsent(event.target.checked)} disabled={!signedIn}/><span><b>Share anonymous shopping activity for retailer insights</b><small>When enabled, limited events such as product views and basket additions may be counted in aggregated reports. Search text, names, addresses, payment details and individual shopping histories are not shown to retailers.</small></span></label><button className="workspace-primary-button" disabled={!signedIn||settingsBusy||analyticsConsent===props.shopperAnalyticsConsent} onClick={async()=>{setSettingsBusy(true);setSettingsMessage('');try{await props.onSaveProfile({display_name:household?.display_name||email.split('@')[0]||'Shopper',preferred_language:language,shopper_analytics_consent:analyticsConsent});setSettingsMessage('Your analytics privacy preference has been saved.')}catch(error){setSettingsMessage(error instanceof Error?error.message:'Could not save your privacy preference.')}finally{setSettingsBusy(false)}}}>{settingsBusy?'Saving…':'Save privacy preference'}</button>{!signedIn&&<p className="workspace-subnote">Sign in to manage analytics consent.</p>}</article></div>
    </section>
  }

  return <section className="shopper-workspace"><PageHeading eyebrow="SOLO BASKET" title="Welcome back to smarter shopping" description="Choose a part of your shopping experience to continue."/><div className="workspace-account-grid"><button className="workspace-account-card workspace-launch-card" onClick={()=>props.onChangePage('shop')}><ShoppingBasket size={24}/><b>Shop groceries</b><span>Browse products and build a basket</span><ArrowRight size={16}/></button><button className="workspace-account-card workspace-launch-card" onClick={()=>props.onChangePage('plan')}><CalendarDays size={24}/><b>Plan your meals</b><span>Turn your meal week into a shopping list</span><ArrowRight size={16}/></button><button className="workspace-account-card workspace-launch-card" onClick={()=>props.onChangePage('saved')}><Heart size={24}/><b>Saved products</b><span>Return to your usual groceries</span><ArrowRight size={16}/></button></div></section>
}
