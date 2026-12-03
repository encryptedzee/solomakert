import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, Building2, Clock3, MapPin, Search, ShoppingBasket,
  Store, Utensils, Shirt, Smartphone, Sparkles, House, Briefcase, Package,
  RefreshCw, CheckCircle2, MapPinned,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Database } from '../lib/database.types'

type Storefront = Database['public']['Tables']['merchant_storefronts']['Row']
type Retailer = Database['public']['Tables']['retailers']['Row']
type StoreRow = Database['public']['Tables']['stores']['Row']
type MarketplaceCard = {
  storefront: Storefront
  retailer: Retailer
  stores: StoreRow[]
  productCount: number
  mealCount: number
  recipeCount: number
}

const categories = [
  { id: 'grocery', label: 'Supermarkets', short: 'Groceries', title: 'Your everyday essentials', description: 'Explore supermarkets, fresh produce and household favourites.', icon: ShoppingBasket, art: 'grocery', image: '/approved-assets/hero-produce.webp' },
  { id: 'restaurant', label: 'Restaurants', short: 'Food & meals', title: 'Good food, ready when you are', description: 'Discover menus, prepared meals and places to eat.', icon: Utensils, art: 'restaurant', image: '/approved-assets/meal-planner.webp' },
  { id: 'fashion', label: 'Fashion', short: 'Style', title: 'Find your next favourite', description: 'Browse clothing, shoes and accessories from connected sellers.', icon: Shirt, art: 'fashion' },
  { id: 'electronics', label: 'Electronics', short: 'Technology', title: 'Useful technology, all together', description: 'Discover devices, accessories and everyday tech.', icon: Smartphone, art: 'electronics' },
  { id: 'beauty', label: 'Beauty & care', short: 'Beauty', title: 'Everyday care and more', description: 'Explore beauty, personal care and wellness essentials.', icon: Sparkles, art: 'beauty' },
  { id: 'home_living', label: 'Home & living', short: 'Home', title: 'Make more of your space', description: 'Find homeware, kitchen items and useful things for living.', icon: House, art: 'home' },
  { id: 'services', label: 'Services', short: 'Services', title: 'Find services near you', description: 'Discover service businesses connected to Solo Basket.', icon: Briefcase, art: 'services' },
  { id: 'general', label: 'More to explore', short: 'More', title: 'Explore more businesses', description: 'Discover other independent businesses and specialist shops.', icon: Package, art: 'more' },
]

const safeImage = (value: string | null) => {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

function verticalMatches(vertical: string, selected: string) {
  const value = vertical.toLowerCase()
  if (selected === 'all') return true
  if (selected === 'grocery') return value === 'grocery' || value === 'supermarket'
  if (selected === 'general') return value === 'general' || value === 'other'
  return value === selected
}

function verticalLabel(vertical: string) {
  return categories.find(item => verticalMatches(vertical, item.id))?.label ?? vertical.replaceAll('_', ' ')
}

function fallbackImage(vertical: string) {
  const category = categories.find(item => verticalMatches(vertical, item.id))
  return category?.image ?? null
}

export default function ShopperMarketplace({ onSelectStore, onSell }: { onSelectStore: (storeId: string) => void; onSell: () => void }) {
  const [businesses, setBusinesses] = useState<MarketplaceCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')

  async function loadMarketplace() {
    if (!supabase) {
      setBusinesses([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data: storefronts, error: storefrontError } = await supabase
        .from('merchant_storefronts')
        .select('*')
        .eq('is_published', true)
        .order('display_name')
      if (storefrontError) throw storefrontError

      const retailerIds = Array.from(new Set((storefronts ?? []).map(item => item.retailer_id)))
      if (!retailerIds.length) {
        setBusinesses([])
        return
      }

      const [retailerResult, storeResult, listingResult, recipeResult] = await Promise.all([
        supabase.from('retailers').select('*').in('id', retailerIds).eq('status', 'active'),
        supabase.from('stores').select('*').in('retailer_id', retailerIds).eq('status', 'active').order('name'),
        supabase.from('retailer_products').select('id,retailer_id,listing_type').in('retailer_id', retailerIds).eq('is_active', true).eq('is_published', true),
        supabase.from('recipes').select('id,retailer_id').in('retailer_id', retailerIds).eq('status', 'published'),
      ])
      if (retailerResult.error) throw retailerResult.error
      if (storeResult.error) throw storeResult.error
      if (listingResult.error) throw listingResult.error
      if (recipeResult.error) throw recipeResult.error

      const retailerMap = new Map((retailerResult.data ?? []).map(item => [item.id, item]))
      const next = (storefronts ?? []).flatMap(storefront => {
        const retailer = retailerMap.get(storefront.retailer_id)
        if (!retailer) return []
        const stores = (storeResult.data ?? []).filter(store => store.retailer_id === retailer.id)
        const listings = (listingResult.data ?? []).filter(item => item.retailer_id === retailer.id)
        const recipes = (recipeResult.data ?? []).filter(item => item.retailer_id === retailer.id)
        return [{
          storefront,
          retailer,
          stores,
          productCount: listings.length,
          mealCount: listings.filter(item => item.listing_type === 'prepared_meal').length,
          recipeCount: recipes.length,
        }]
      })
      setBusinesses(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load the marketplace.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadMarketplace()
  }, [])

  const filtered = useMemo(() => businesses.filter(item => {
    const matchesCategory = verticalMatches(item.storefront.primary_vertical, category)
    const searchText = [
      item.storefront.display_name,
      item.storefront.tagline,
      item.storefront.about,
      item.retailer.name,
      item.storefront.primary_vertical,
      ...categories.filter(entry => verticalMatches(item.storefront.primary_vertical, entry.id)).flatMap(entry => [entry.label, entry.short, entry.title]),
    ].filter(Boolean).join(' ').toLowerCase()
    return matchesCategory && searchText.includes(query.trim().toLowerCase())
  }), [businesses, category, query])

  const categoryCounts = useMemo(() => Object.fromEntries(
    categories.map(item => [item.id, businesses.filter(business => verticalMatches(business.storefront.primary_vertical, item.id)).length])
  ), [businesses])

  const chooseCategory = (next: string) => {
    setCategory(next)
    window.requestAnimationFrame(() => document.getElementById('marketplace-businesses')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return <section className="shopper-workspace marketplace-workspace">
    <section className="marketplace-hero">
      <div className="marketplace-hero-copy">
        <span className="marketplace-eyebrow"><span/> THE SOLO BASKET MARKETPLACE</span>
        <h1>One place to discover.<br/><em>More ways to shop.</em></h1>
        <p>From your weekly supermarket shop to a restaurant meal, fashion and everyday services — explore businesses connected to one marketplace.</p>
        <div className="marketplace-hero-actions">
          <button className="marketplace-hero-primary" onClick={() => chooseCategory('grocery')}>Explore supermarkets <ArrowRight size={16}/></button>
          <button className="marketplace-hero-secondary" onClick={() => chooseCategory('restaurant')}>Find restaurants</button>
        </div>
        <div className="marketplace-trust-line">
          <span><CheckCircle2 size={14}/> Independent businesses</span>
          <span><CheckCircle2 size={14}/> One shopping destination</span>
        </div>
      </div>
      <div className="marketplace-hero-art" aria-label="Supermarket and restaurant shopping">
        <div className="marketplace-art-orbit"/>
        <div className="marketplace-art-main">
          <img src="/approved-assets/hero-produce.webp" alt="Fresh produce at a supermarket" loading="lazy"/>
          <span><ShoppingBasket size={14}/> SUPERMARKETS</span>
        </div>
        <div className="marketplace-art-food">
          <img src="/approved-assets/meal-planner.webp" alt="A freshly prepared meal" loading="lazy"/>
          <span><Utensils size={13}/> RESTAURANTS</span>
        </div>
        <div className="marketplace-art-category marketplace-art-fashion"><Shirt size={17}/><span>Fashion</span></div>
        <div className="marketplace-art-category marketplace-art-tech"><Smartphone size={17}/><span>Electronics</span></div>
        <div className="marketplace-art-category marketplace-art-home"><House size={17}/><span>Home & living</span></div>
      </div>
      <div className="marketplace-hero-bottom">
        <span>{businesses.length} connected {businesses.length === 1 ? 'business' : 'businesses'}</span>
        <span>Browse stores that choose to join Solo Basket</span>
      </div>
    </section>

    <section className="marketplace-discovery">
      <div className="marketplace-section-heading">
        <div><span className="marketplace-section-kicker">FIND YOUR NEXT FAVOURITE</span><h2>Explore by category</h2><p>Different businesses. Experiences designed around what you want to shop for.</p></div>
        <button onClick={() => { setCategory('all'); setQuery(''); }}>View everything <ArrowRight size={15}/></button>
      </div>
      <div className="marketplace-department-grid">
        {categories.map(item => {
          const Icon = item.icon
          const isImage = Boolean(item.image)
          return <button type="button" key={item.id} className={'marketplace-department-card marketplace-department-' + item.art} onClick={() => chooseCategory(item.id)}>
            <span className="marketplace-department-art">
              {isImage ? <img src={item.image} alt="" loading="lazy"/> : <span className="marketplace-department-symbol"><Icon size={31} strokeWidth={1.5}/></span>}
              <span className="marketplace-department-count">{categoryCounts[item.id] ?? 0} shops</span>
            </span>
            <span className="marketplace-department-copy"><b>{item.label}</b><small>{item.description}</small></span>
            <ArrowRight className="marketplace-department-arrow" size={16}/>
          </button>
        })}
      </div>
    </section>

    <section className="marketplace-business-section" id="marketplace-businesses">
      <div className="marketplace-business-heading">
        <div><span className="marketplace-section-kicker">CONNECTED BUSINESSES</span><h2>{category === 'all' ? 'Discover businesses' : categories.find(item => item.id === category)?.label}</h2><p>{loading ? 'Finding published storefronts…' : filtered.length + ' published ' + (filtered.length === 1 ? 'business' : 'businesses') + ' available in this view'}</p></div>
        <button className="marketplace-refresh" onClick={() => void loadMarketplace()} aria-label="Refresh marketplace" disabled={loading}><RefreshCw size={15}/> Refresh</button>
      </div>
      <div className="marketplace-search">
        <Search size={18}/>
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search connected shops, restaurants and businesses…"/>
        {query && <button className="marketplace-clear-search" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
      </div>
      <div className="marketplace-filter-strip">
        <button className={category === 'all' ? 'selected' : ''} onClick={() => setCategory('all')}>All businesses</button>
        {categories.map(item => <button key={item.id} className={category === item.id ? 'selected' : ''} onClick={() => setCategory(item.id)}>{item.short}</button>)}
      </div>

      {loading ? <div className="marketplace-state"><span className="marketplace-spinner"/><b>Loading connected businesses…</b><p>Published shops will appear here.</p></div> :
        error ? <div className="marketplace-state marketplace-state-error"><b>Marketplace could not load</b><p>{error}</p><button onClick={() => void loadMarketplace()}>Try again</button></div> :
        filtered.length ? <div className="marketplace-store-grid">{filtered.map(item => {
          const logo = safeImage(item.storefront.logo_url || item.retailer.logo_url)
          const cover = safeImage(item.storefront.cover_image_url || item.retailer.cover_image_url) || fallbackImage(item.storefront.primary_vertical)
          const vertical = item.storefront.primary_vertical
          const category = categories.find(entry => verticalMatches(vertical, entry.id))
          const Icon = category?.icon ?? Store
          return <article className="marketplace-store-card" key={item.storefront.id}>
            <div className="marketplace-store-cover">
              {cover ? <img src={cover} alt="" loading="lazy"/> : <div className={'marketplace-cover-placeholder marketplace-cover-' + (category?.art ?? 'more')}><Icon size={36}/></div>}
              <span className="marketplace-vertical">{verticalLabel(vertical)}</span>
              {item.stores.length > 1 && <span className="marketplace-location-count"><MapPinned size={12}/>{item.stores.length} locations</span>}
            </div>
            <div className="marketplace-store-body">
              <div className="marketplace-store-title"><span className="marketplace-store-logo">{logo ? <img src={logo} alt=""/> : <Icon size={19}/>}</span><div><h3>{item.storefront.display_name}</h3><small>{item.storefront.tagline || item.retailer.merchant_type.replaceAll('_', ' ')}</small></div></div>
              <p>{item.storefront.about || 'A connected business on the Solo Basket marketplace.'}</p>
              <div className="marketplace-store-facts">
                <span><Package size={13}/>{item.productCount} listings</span>
                {item.mealCount > 0 && <span><Utensils size={13}/>{item.mealCount} meals</span>}
                {item.recipeCount > 0 && <span><Clock3 size={13}/>{item.recipeCount} recipes</span>}
              </div>
              {item.stores.length > 1 ? <div className="marketplace-store-locations marketplace-store-location-choices" aria-label="Choose a business location">
                {item.stores.map(store => <button type="button" key={store.id} onClick={() => onSelectStore(store.id)}><MapPin size={12}/><span>{[store.name, store.city].filter(Boolean).join(' · ') || 'Business location'}</span><ArrowRight size={12}/></button>)}
              </div> : <div className="marketplace-store-locations">{item.stores.map(store => <span key={store.id}><MapPin size={12}/>{[store.name, store.city].filter(Boolean).join(' · ') || 'Business location'}</span>)}</div>}
              {item.stores.length === 1 && <button onClick={() => onSelectStore(item.stores[0].id)}>{verticalMatches(vertical, 'grocery') ? 'Shop supermarket' : verticalMatches(vertical, 'restaurant') ? 'Explore restaurant' : 'Explore business'} <ArrowRight size={15}/></button>}
              {!item.stores.length && <button disabled>{verticalMatches(vertical, 'grocery') ? 'Supermarket' : verticalMatches(vertical, 'restaurant') ? 'Restaurant' : 'Business'} not available <ArrowRight size={15}/></button>}
            </div>
          </article>
        })}</div> :
        <div className="marketplace-state marketplace-state-empty">
          <span><Building2 size={27}/></span>
          <b>{businesses.length ? 'No businesses in this category yet' : 'The marketplace is opening up'}</b>
          <p>{businesses.length ? 'Try another category or clear your search. New businesses appear when they publish their storefronts.' : 'When a business chooses to connect with Solo Basket and publishes its storefront, its real catalogue and locations will appear here.'}</p>
          <button onClick={onSell}>Connect a business <ArrowRight size={15}/></button>
        </div>
      }
    </section>

    <section className="marketplace-merchant-invite">
      <div><span className="marketplace-section-kicker">FOR BUSINESS OWNERS</span><h2>Your business. Your storefront. Your customers.</h2><p>Connect your business when you are ready. Manage your catalogue, orders and fulfilment through one merchant workspace.</p></div>
      <button onClick={onSell}>Bring your business to Solo Basket <ArrowRight size={16}/></button>
    </section>
  </section>
}
