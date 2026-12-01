import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Building2, Clock3, MapPin, Search, ShoppingBag, Store, Utensils, Shirt, Smartphone, Sparkles, House, Briefcase, Package, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Database } from '../lib/database.types'

type Storefront = Database['public']['Tables']['merchant_storefronts']['Row']
type Retailer = Database['public']['Tables']['retailers']['Row']
type StoreRow = Database['public']['Tables']['stores']['Row']
type MarketplaceCard = { storefront: Storefront; retailer: Retailer; stores: StoreRow[]; productCount: number; mealCount: number; recipeCount: number }

const categories = [
  { id: 'all', label: 'All businesses', icon: Store },
  { id: 'grocery', label: 'Groceries', icon: ShoppingBag },
  { id: 'restaurant', label: 'Restaurants & meals', icon: Utensils },
  { id: 'fashion', label: 'Fashion', icon: Shirt },
  { id: 'electronics', label: 'Electronics', icon: Smartphone },
  { id: 'beauty', label: 'Beauty', icon: Sparkles },
  { id: 'home_living', label: 'Home & living', icon: House },
  { id: 'services', label: 'Services', icon: Briefcase },
  { id: 'general', label: 'Other', icon: Package },
]
const safeImage = (value: string | null) => {
  if (!value) return null
  try { const url = new URL(value); return url.protocol === 'https:' ? url.toString() : null } catch { return null }
}

export default function ShopperMarketplace({ onSelectStore, onSell }: { onSelectStore: (storeId: string) => void; onSell: () => void }) {
  const [businesses, setBusinesses] = useState<MarketplaceCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')

  async function loadMarketplace() {
    if (!supabase) { setBusinesses([]); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const { data: storefronts, error: storefrontError } = await supabase.from('merchant_storefronts').select('*').eq('is_published', true).order('display_name')
      if (storefrontError) throw storefrontError
      const retailerIds = Array.from(new Set((storefronts ?? []).map(item => item.retailer_id)))
      if (!retailerIds.length) { setBusinesses([]); return }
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
      const retailerMap = new Map((retailerResult.data ?? []).map(item => [item.id,item]))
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
    } finally { setLoading(false) }
  }

  useEffect(() => { void loadMarketplace() }, [])

  const filtered = useMemo(() => businesses.filter(item => {
    const matchesCategory = category === 'all' || item.storefront.primary_vertical === category
    const text = [item.storefront.display_name,item.storefront.tagline,item.storefront.about,item.retailer.name].filter(Boolean).join(' ').toLowerCase()
    return matchesCategory && text.includes(query.trim().toLowerCase())
  }), [businesses,category,query])

  return <section className="shopper-workspace marketplace-workspace">
    <div className="marketplace-heading"><div><span className="workspace-eyebrow">THE SOLO BASKET MARKETPLACE</span><h1>Discover businesses.</h1><p>One place to explore connected shops, restaurants and local businesses. Each business manages its own products, prices and orders.</p></div><button className="workspace-outline-button" onClick={onSell}><Store size={16}/> Sell on Solo Basket</button></div>
    <div className="marketplace-search"><Search size={18}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search businesses, meals, shops or categories…"/><button onClick={() => void loadMarketplace()} aria-label="Refresh marketplace"><RefreshCw size={16}/></button></div>
    <div className="marketplace-category-strip">{categories.map(item => <button key={item.id} className={category===item.id?'selected':''} onClick={() => setCategory(item.id)}><item.icon size={17}/><span>{item.label}</span></button>)}</div>
    <div className="marketplace-results-heading"><div><h2>{category === 'all' ? 'Connected businesses' : categories.find(item => item.id === category)?.label}</h2><p>{filtered.length} published business{filtered.length===1?'':'es'}</p></div><span>Only active, published storefronts are shown</span></div>
    {loading ? <div className="marketplace-empty"><span className="marketplace-spinner"/><b>Loading connected businesses…</b></div> :
      error ? <div className="marketplace-empty"><b>Marketplace could not load</b><p>{error}</p><button onClick={() => void loadMarketplace()}>Try again</button></div> :
      filtered.length ? <div className="marketplace-store-grid">{filtered.map(item => {
        const logo = safeImage(item.storefront.logo_url || item.retailer.logo_url)
        const cover = safeImage(item.storefront.cover_image_url || item.retailer.cover_image_url)
        const icon = item.storefront.primary_vertical === 'restaurant' ? Utensils : item.storefront.primary_vertical === 'fashion' ? Shirt : item.storefront.primary_vertical === 'electronics' ? Smartphone : item.storefront.primary_vertical === 'beauty' ? Sparkles : item.storefront.primary_vertical === 'home_living' ? House : item.storefront.primary_vertical === 'services' ? Briefcase : ShoppingBag
        const Icon = icon
        return <article className="marketplace-store-card" key={item.storefront.id}>
          <div className="marketplace-store-cover">{cover ? <img src={cover} alt="" loading="lazy"/> : <div className="marketplace-cover-placeholder"><Icon size={36}/></div>}
            <span className="marketplace-vertical">{item.storefront.primary_vertical.replaceAll('_',' ')}</span>
          </div>
          <div className="marketplace-store-body"><div className="marketplace-store-title"><span className="marketplace-store-logo">{logo ? <img src={logo} alt=""/> : <Icon size={20}/>}</span><div><h3>{item.storefront.display_name}</h3><small>{item.storefront.tagline || item.retailer.merchant_type.replaceAll('_',' ')}</small></div></div>
            <p>{item.storefront.about || 'A connected business on the Solo Basket marketplace.'}</p>
            <div className="marketplace-store-facts"><span><Package size={14}/>{item.productCount} listings</span>{item.mealCount>0&&<span><Utensils size={14}/>{item.mealCount} meals</span>}{item.recipeCount>0&&<span><Clock3 size={14}/>{item.recipeCount} recipes</span>}</div>
            <div className="marketplace-store-locations">{item.stores.slice(0,2).map(store=><span key={store.id}><MapPin size={13}/>{[store.name,store.city].filter(Boolean).join(' · ')}</span>)}{item.stores.length>2&&<small>+{item.stores.length-2} more locations</small>}</div>
            <button disabled={!item.stores.length} onClick={() => item.stores[0] && onSelectStore(item.stores[0].id)}>Shop this business <ArrowRight size={15}/></button>
          </div>
        </article>
      })}</div> :
      <div className="marketplace-empty"><span><Building2 size={29}/></span><h3>{businesses.length ? 'No businesses in this category yet' : 'The marketplace is getting ready'}</h3><p>{businesses.length ? 'Try another category or search for a different business.' : 'No merchant storefronts have been published yet. As businesses complete onboarding and verification, their real shops will appear here.'}</p><button onClick={onSell}>Connect your business <ArrowRight size={15}/></button></div>
    }
  </section>
}
