import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, Building2, Clock3, MapPin, Search, ShoppingBasket,
  Store, Utensils, Shirt, Smartphone, Sparkles, House, Briefcase, Package,
  RefreshCw, CheckCircle2, MapPinned, ChevronRight,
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
  { id: 'grocery', label: 'Supermarkets', short: 'Groceries', strap: 'Fresh food & everyday essentials', description: 'Fresh produce, pantry favourites and household essentials.', icon: ShoppingBasket, art: 'grocery', image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=85' },
  { id: 'restaurant', label: 'Restaurants', short: 'Dining', strap: 'Menus & prepared meals', description: 'Discover restaurants, menus, prepared meals and local favourites.', icon: Utensils, art: 'restaurant', image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=85' },
  { id: 'fashion', label: 'Fashion', short: 'Style', strap: 'Clothing & accessories', description: 'Explore clothing, shoes, accessories and independent fashion stores.', icon: Shirt, art: 'fashion', image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85' },
  { id: 'electronics', label: 'Electronics', short: 'Technology', strap: 'Devices & everyday tech', description: 'Discover phones, computers, devices and useful technology.', icon: Smartphone, art: 'electronics', image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85' },
  { id: 'beauty', label: 'Beauty & care', short: 'Beauty', strap: 'Personal care & wellness', description: 'Explore beauty, skincare, haircare and personal care products.', icon: Sparkles, art: 'beauty', image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85' },
  { id: 'home_living', label: 'Home & living', short: 'Home', strap: 'Everything for your space', description: 'Find homeware, kitchen items, furniture and everyday living essentials.', icon: House, art: 'home', image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85' },
  { id: 'services', label: 'Services', short: 'Services', strap: 'Local and professional services', description: 'Find connected service providers and specialists.', icon: Briefcase, art: 'services', image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85' },
  { id: 'general', label: 'More to explore', short: 'More', strap: 'Independent specialist shops', description: 'Discover other independent businesses connected to Solo Basket.', icon: Package, art: 'more', image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=85' },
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
  const value = vertical.toLowerCase().replaceAll('-', '_').trim()
  if (selected === 'all') return true
  if (selected === 'grocery') return ['grocery', 'supermarket', 'groceries'].includes(value)
  if (selected === 'general') return ['general', 'other', 'retail_store'].includes(value)
  return value === selected
}

function verticalLabel(vertical: string) {
  return categories.find(item => verticalMatches(vertical, item.id))?.label ?? vertical.replaceAll('_', ' ')
}

function fallbackImage(vertical: string) {
  return categories.find(item => verticalMatches(vertical, item.id))?.image ?? null
}

export default function ShopperMarketplace({ onSelectStore, onSell }: { onSelectStore: (storeId: string, vertical: string) => void; onSell: () => void }) {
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
      ...categories.filter(entry => verticalMatches(item.storefront.primary_vertical, entry.id)).flatMap(entry => [entry.label, entry.short, entry.strap, entry.description]),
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

  return <section className="shopper-workspace sb-marketplace">
    <section className="sb-marketplace-hero">
      <div className="sb-marketplace-hero-copy">
        <span className="sb-marketplace-eyebrow"><i/> THE SOLO BASKET MARKETPLACE</span>
        <h1>One destination.<br/><em>Every kind of shopping.</em></h1>
        <p>Discover independent stores across groceries, dining, style, technology and more — all connected through one shopping experience.</p>
        <div className="sb-marketplace-hero-actions">
          <button className="sb-marketplace-primary" onClick={() => document.getElementById('sb-departments')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Explore departments <ArrowRight size={16}/></button>
          <span>One marketplace · Many business experiences</span>
        </div>
        <div className="sb-marketplace-trust">
          <span><CheckCircle2 size={14}/> Independent businesses</span>
          <span><CheckCircle2 size={14}/> One connected checkout</span>
        </div>
      </div>
      <div className="sb-marketplace-hero-media" aria-label="A preview of the shopping departments">
        <div className="sb-marketplace-hero-photo"><img src={categories[0].image} alt="Fresh produce at a market" loading="eager"/><span>SUPERMARKETS</span></div>
        <div className="sb-marketplace-hero-photo"><img src={categories[1].image} alt="Restaurant dining" loading="lazy"/><span>RESTAURANTS</span></div>
        <div className="sb-marketplace-hero-photo"><img src={categories[2].image} alt="Fashion and clothing" loading="lazy"/><span>FASHION</span></div>
        <div className="sb-marketplace-hero-photo"><img src={categories[3].image} alt="Technology products" loading="lazy"/><span>TECHNOLOGY</span></div>
        <div className="sb-marketplace-floating-label"><b>More to discover</b><span>Beauty · Home · Services</span></div>
      </div>
      <div className="sb-marketplace-hero-foot"><span>{businesses.length} connected {businesses.length === 1 ? 'business' : 'businesses'}</span><span>Only published, connected businesses appear in the directory.</span></div>
    </section>

    <section className="sb-marketplace-section" id="sb-departments">
      <div className="sb-marketplace-section-head">
        <div><span className="sb-marketplace-kicker">FIND YOUR NEXT FAVOURITE</span><h2>Explore departments</h2><p>Choose the kind of shopping you came for.</p></div>
        <button onClick={() => chooseCategory('all')}>View all departments <ArrowRight size={15}/></button>
      </div>
      <div className="sb-department-grid">
        {categories.map(item => <button type="button" key={item.id} className="sb-department-card" onClick={() => chooseCategory(item.id)}>
          <span className="sb-department-image"><img src={item.image} alt="" loading="lazy"/><i>{categoryCounts[item.id] ?? 0} {categoryCounts[item.id] === 1 ? 'store' : 'stores'}</i></span>
          <span className="sb-department-copy"><b>{item.label}</b><small>{item.strap}</small></span>
          <ArrowRight className="sb-department-arrow" size={16}/>
        </button>)}
      </div>
    </section>

    <section className="sb-marketplace-section sb-marketplace-discover">
      <div className="sb-marketplace-section-head">
        <div><span className="sb-marketplace-kicker">SHOP YOUR WAY</span><h2>Explore a little further</h2><p>Different businesses, each with an experience shaped around what they sell.</p></div>
      </div>
      <div className="sb-discovery-tiles">
        <button className="sb-discovery-tile sb-discovery-home" onClick={() => chooseCategory('home_living')}><img src={categories[5].image} alt="" loading="lazy"/><span><b>Make room for more.</b><small>Explore home & living</small></span><ArrowRight size={17}/></button>
        <button className="sb-discovery-tile sb-discovery-fashion" onClick={() => chooseCategory('fashion')}><img src={categories[2].image} alt="" loading="lazy"/><span><b>Find your style.</b><small>Fashion & accessories</small></span><ArrowRight size={17}/></button>
        <button className="sb-discovery-tile sb-discovery-tech" onClick={() => chooseCategory('electronics')}><img src={categories[3].image} alt="" loading="lazy"/><span><b>Tech for today.</b><small>Devices & technology</small></span><ArrowRight size={17}/></button>
      </div>
    </section>

    <section className="sb-marketplace-section" id="marketplace-businesses">
      <div className="sb-marketplace-section-head sb-connected-head">
        <div><span className="sb-marketplace-kicker">CONNECTED BUSINESSES</span><h2>{category === 'all' ? 'Discover stores' : categories.find(item => item.id === category)?.label}</h2><p>{loading ? 'Finding published storefronts…' : filtered.length + ' published ' + (filtered.length === 1 ? 'business' : 'businesses') + ' in this view'}</p></div>
        <button className="sb-refresh" onClick={() => void loadMarketplace()} aria-label="Refresh marketplace" disabled={loading}><RefreshCw size={15}/>{loading ? 'Refreshing' : 'Refresh'}</button>
      </div>
      <div className="sb-market-search"><Search size={18}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search stores, restaurants and businesses…"/>{query && <button onClick={() => setQuery('')} aria-label="Clear search">×</button>}</div>
      <div className="sb-market-filters">
        <button className={category === 'all' ? 'active' : ''} onClick={() => setCategory('all')}>All businesses</button>
        {categories.map(item => <button key={item.id} className={category === item.id ? 'active' : ''} onClick={() => setCategory(item.id)}>{item.short}</button>)}
      </div>

      {loading ? <div className="sb-market-state"><span className="marketplace-spinner"/><b>Loading connected businesses…</b><p>Published stores will appear here.</p></div> :
        error ? <div className="sb-market-state sb-market-error"><b>Marketplace could not load</b><p>{error}</p><button onClick={() => void loadMarketplace()}>Try again</button></div> :
        filtered.length ? <div className="sb-store-grid">{filtered.map(item => {
          const logo = safeImage(item.storefront.logo_url || item.retailer.logo_url)
          const cover = safeImage(item.storefront.cover_image_url || item.retailer.cover_image_url) || fallbackImage(item.storefront.primary_vertical)
          const vertical = item.storefront.primary_vertical
          const category = categories.find(entry => verticalMatches(vertical, entry.id))
          const Icon = category?.icon ?? Store
          const openStore = (storeId: string) => onSelectStore(storeId, vertical)
          return <article className="sb-store-card" key={item.storefront.id}>
            <div className="sb-store-cover">
              {cover ? <img src={cover} alt="" loading="lazy"/> : <div className="sb-store-placeholder"><Icon size={34}/></div>}
              <span>{verticalLabel(vertical)}</span>
              {item.stores.length > 1 && <small><MapPinned size={12}/>{item.stores.length} locations</small>}
            </div>
            <div className="sb-store-body">
              <div className="sb-store-title"><span>{logo ? <img src={logo} alt=""/> : <Icon size={18}/>}</span><div><h3>{item.storefront.display_name}</h3><small>{item.storefront.tagline || item.retailer.merchant_type.replaceAll('_', ' ')}</small></div></div>
              <p>{item.storefront.about || 'A connected business on the Solo Basket marketplace.'}</p>
              <div className="sb-store-facts"><span><Package size={13}/>{item.productCount} listings</span>{item.mealCount > 0 && <span><Utensils size={13}/>{item.mealCount} meals</span>}{item.recipeCount > 0 && <span><Clock3 size={13}/>{item.recipeCount} recipes</span>}</div>
              {item.stores.length > 1 ? <div className="sb-store-locations" aria-label="Choose a business location">{item.stores.map(store => <button type="button" key={store.id} onClick={() => openStore(store.id)}><MapPin size={12}/><span>{[store.name, store.city].filter(Boolean).join(' · ') || 'Business location'}</span><ChevronRight size={13}/></button>)}</div> : item.stores.length === 1 ? <div className="sb-store-location"><MapPin size={12}/>{[item.stores[0].name, item.stores[0].city].filter(Boolean).join(' · ') || 'Business location'}</div> : null}
              {item.stores.length === 1 && <button className="sb-store-open" onClick={() => openStore(item.stores[0].id)}>{verticalMatches(vertical, 'grocery') ? 'Shop supermarket' : verticalMatches(vertical, 'restaurant') ? 'Explore restaurant' : 'Explore business'} <ArrowRight size={15}/></button>}
              {!item.stores.length && <button className="sb-store-open" disabled>Store not available <ArrowRight size={15}/></button>}
            </div>
          </article>
        })}</div> :
        <div className="sb-market-state sb-market-empty"><span><Building2 size={27}/></span><b>{businesses.length ? 'No businesses in this category yet' : 'The marketplace is opening up'}</b><p>{businesses.length ? 'Try another department or clear your search. New businesses appear here when they publish their storefronts.' : 'When a business connects to Solo Basket and publishes its storefront, its real catalogue and locations will appear here.'}</p><button onClick={onSell}>Connect a business <ArrowRight size={15}/></button></div>
      }
    </section>

    <section className="sb-merchant-invite">
      <div><span className="sb-marketplace-kicker">FOR BUSINESS OWNERS</span><h2>Your business. Your storefront. Your customers.</h2><p>Connect your business when you are ready. Manage your catalogue, orders and fulfilment through one merchant workspace.</p></div>
      <button onClick={onSell}>Bring your business to Solo Basket <ArrowRight size={16}/></button>
    </section>
  </section>
}
