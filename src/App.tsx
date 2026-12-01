import { useMemo, useState } from 'react'
import {
  ArrowDownUp, ArrowRight, Bell, Check, ChevronDown, ChevronRight, Clock3,
  Heart, Leaf, Minus, Plus, Search, ShoppingBasket, SlidersHorizontal,
  Sparkles, Trash2, UserRound, Utensils, X
} from 'lucide-react'

type Product = {
  id: number
  name: string
  detail: string
  price: number
  unit: string
  category: string
  image: string
  badge?: string
}

const products: Product[] = [
  { id: 1, name: 'Fresh avocados', detail: 'Ripe · locally sourced', price: 2500, unit: 'each', category: 'Fresh produce', image: 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=640&auto=format&fit=crop&q=85', badge: 'Popular' },
  { id: 2, name: 'Farm eggs', detail: 'Tray of 6 · Grade A', price: 4200, unit: '6 pack', category: 'Dairy & eggs', image: 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?w=640&auto=format&fit=crop&q=85' },
  { id: 3, name: 'Whole milk', detail: 'Fresh dairy · 1 litre', price: 3200, unit: '1 litre', category: 'Dairy & eggs', image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=640&auto=format&fit=crop&q=85' },
  { id: 4, name: 'Sweet bananas', detail: 'Naturally sweet · Bunch', price: 1800, unit: 'bunch', category: 'Fresh produce', image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=640&auto=format&fit=crop&q=85', badge: 'Good value' },
  { id: 5, name: 'Rolled oats', detail: 'Whole grain · 500g', price: 6500, unit: '500g', category: 'Pantry', image: 'https://images.unsplash.com/photo-1614961233913-a5113a4a34ed?w=640&auto=format&fit=crop&q=85' },
  { id: 6, name: 'Red tomatoes', detail: 'Fresh · 1kg pack', price: 2800, unit: '1kg', category: 'Fresh produce', image: 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?w=640&auto=format&fit=crop&q=85' },
  { id: 7, name: 'Long grain rice', detail: 'Everyday staple · 1kg', price: 3800, unit: '1kg', category: 'Pantry', image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=640&auto=format&fit=crop&q=85' },
  { id: 8, name: 'Baby spinach', detail: 'Washed greens · 200g', price: 2400, unit: '200g', category: 'Fresh produce', image: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=640&auto=format&fit=crop&q=85' },
]

const categories = ['All items', 'Fresh produce', 'Dairy & eggs', 'Pantry']
const money = (value: number) => new Intl.NumberFormat('en-TZ', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 }).format(value)

export default function App() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All items')
  const [basket, setBasket] = useState<Record<number, number>>({ 1: 2, 3: 1, 6: 1 })
  const [saved, setSaved] = useState<number[]>([])
  const [showBasket, setShowBasket] = useState(false)
  const [sort, setSort] = useState<'featured' | 'price'>('featured')

  const filtered = useMemo(() => {
    const items = products.filter((product) =>
      (category === 'All items' || product.category === category) &&
      (product.name.toLowerCase().includes(query.toLowerCase()) || product.detail.toLowerCase().includes(query.toLowerCase()))
    )
    return sort === 'price' ? [...items].sort((a, b) => a.price - b.price) : items
  }, [category, query, sort])

  const basketItems = products.filter((product) => (basket[product.id] ?? 0) > 0)
  const basketCount = Object.values(basket).reduce((sum, count) => sum + count, 0)
  const subtotal = basketItems.reduce((sum, product) => sum + product.price * basket[product.id], 0)

  const updateQuantity = (id: number, delta: number) => {
    setBasket((current) => {
      const next = { ...current, [id]: Math.max(0, (current[id] ?? 0) + delta) }
      if (next[id] === 0) delete next[id]
      return next
    })
  }

  const toggleSaved = (id: number) => setSaved((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Solo Basket home">
          <span className="brand-mark"><ShoppingBasket size={21} strokeWidth={2.4} /></span>
          <span>solo<span className="brand-light">basket</span></span>
        </a>
        <div className="store-switcher">
          <span className="store-avatar">S</span>
          <span className="store-copy"><strong>Sample Market</strong><small>Dar es Salaam · Demo</small></span>
          <ChevronDown size={15} />
        </div>
        <nav className="main-nav" aria-label="Main navigation">
          <span className="nav-label">YOUR SHOP</span>
          <a className="nav-link active" href="#discover"><ShoppingBasket size={18} /> Discover</a>
          <a className="nav-link" href="#meal-planner"><Utensils size={18} /> Meal planner <span className="nav-new">NEW</span></a>
          <button className="nav-link" onClick={() => setShowBasket(true)}><ShoppingBasket size={18} /> My basket <span className="nav-count">{basketCount}</span></button>
          <a className="nav-link" href="#saved"><Heart size={18} /> Saved items</a>
          <div className="nav-divider" />
          <span className="nav-label">YOUR SPACE</span>
          <a className="nav-link" href="#household"><UserRound size={18} /> Household</a>
          <a className="nav-link" href="#preferences"><SlidersHorizontal size={18} /> Preferences</a>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-icon"><Sparkles size={17} /></span>
            <strong>A smarter way to shop</strong>
            <p>Build a basket around your budget, meals and everyday needs.</p>
            <a href="#meal-planner">Explore meal planning <ArrowRight size={13} /></a>
          </div>
          <button className="profile-row">
            <span className="profile-avatar">JD</span>
            <span><strong>Welcome shopper</strong><small>Guest experience</small></span>
            <ChevronDown size={15} />
          </button>
        </div>
      </aside>

      <main className="main-content" id="discover">
        <header className="topbar">
          <div className="breadcrumb">Shop <ChevronRight size={14} /> <strong>Discover</strong></div>
          <div className="topbar-actions">
            <span className="demo-pill"><span /> Sample catalogue</span>
            <button className="icon-button notification" aria-label="Notifications"><Bell size={18} /></button>
            <button className="basket-top-button" onClick={() => setShowBasket(true)}>
              <ShoppingBasket size={17} /> <span>Basket</span><b>{basketCount}</b>
            </button>
          </div>
        </header>

        <div className="page-wrap">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">TUESDAY, 1 DECEMBER</p>
              <h1>Good morning. <span>Let's shop smarter.</span></h1>
              <p className="welcome-subtitle">A little planning goes a long way. Find what you need and make every item count.</p>
            </div>
            <div className="household-chip"><span className="household-icon"><UserRound size={16} /></span><span><small>SHOPPING FOR</small><strong>My household</strong></span><ChevronDown size={15} /></div>
          </section>

          <section className="hero-banner" id="meal-planner">
            <div className="hero-content">
              <span className="hero-kicker"><Sparkles size={13} /> YOUR WEEK, WELL PLANNED</span>
              <h2>Good meals.<br />A basket that makes sense.</h2>
              <p>Tell us what you're cooking and we'll help bring the right ingredients together.</p>
              <button className="hero-button" onClick={() => document.getElementById('product-search')?.focus()}>Start with your meals <ArrowRight size={16} /></button>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-circle circle-one" /><div className="hero-circle circle-two" />
              <img src="https://images.unsplash.com/photo-1547592180-85f173990554?w=900&auto=format&fit=crop&q=90" alt="" />
              <div className="floating-note"><span><Leaf size={15} /></span><div><strong>Less guesswork</strong><small>More thoughtful baskets</small></div></div>
            </div>
          </section>

          <section className="quick-insights">
            <div className="insight-item"><span className="insight-icon green"><Leaf size={17} /></span><div><strong>Shop with purpose</strong><small>Choose what your home needs</small></div></div>
            <div className="insight-item"><span className="insight-icon peach"><Clock3 size={17} /></span><div><strong>Save planning time</strong><small>Keep your essentials together</small></div></div>
            <div className="insight-item"><span className="insight-icon lavender"><Sparkles size={17} /></span><div><strong>Make your budget work</strong><small>See your basket as it grows</small></div></div>
          </section>

          <section className="products-section">
            <div className="section-heading">
              <div><p className="eyebrow">THE EVERYDAY EDIT</p><h2>Find your essentials</h2><p className="section-subtitle">Explore the sample catalogue and add what you need.</p></div>
              <button className="text-action" onClick={() => { setCategory('All items'); setQuery('') }}>View all products <ArrowRight size={15} /></button>
            </div>
            <div className="catalogue-toolbar">
              <div className="category-tabs">
                {categories.map((item) => <button key={item} className={category === item ? 'category-tab selected' : 'category-tab'} onClick={() => setCategory(item)}>{item}</button>)}
              </div>
              <div className="catalogue-tools">
                <label className="search-box"><Search size={17} /><input id="product-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products..." /><kbd>/</kbd></label>
                <button className="sort-button" onClick={() => setSort((current) => current === 'featured' ? 'price' : 'featured')}><ArrowDownUp size={15} /> {sort === 'featured' ? 'Featured' : 'Price: low to high'}</button>
              </div>
            </div>
            <div className="product-grid">
              {filtered.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-image-wrap">
                    <img src={product.image} alt={product.name} loading="lazy" />
                    {product.badge && <span className="product-badge">{product.badge}</span>}
                    <button className={saved.includes(product.id) ? 'save-button saved' : 'save-button'} aria-label={saved.includes(product.id) ? 'Remove from saved items' : 'Save item'} onClick={() => toggleSaved(product.id)}><Heart size={17} fill={saved.includes(product.id) ? 'currentColor' : 'none'} /></button>
                  </div>
                  <div className="product-info">
                    <span className="product-category">{product.category}</span>
                    <h3>{product.name}</h3><p>{product.detail}</p>
                    <div className="product-buy-row"><div><strong>{money(product.price)}</strong><small> / {product.unit}</small></div>
                      {(basket[product.id] ?? 0) > 0 ? <div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => updateQuantity(product.id, -1)}><Minus size={13} /></button><strong>{basket[product.id]}</strong><button aria-label="Increase quantity" onClick={() => updateQuantity(product.id, 1)}><Plus size={13} /></button></div> : <button className="add-button" onClick={() => updateQuantity(product.id, 1)}><Plus size={15} /> Add</button>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {filtered.length === 0 && <div className="empty-state"><Search size={25} /><strong>No products found</strong><p>Try another search or category.</p><button onClick={() => { setQuery(''); setCategory('All items') }}>Clear filters</button></div>}
          </section>

          <footer className="page-footer"><span>© 2026 Solo Basket</span><span>Thoughtful shopping starts here.</span><span className="footer-demo"><span /> Demonstration experience · Sample prices</span></footer>
        </div>
      </main>

      {showBasket && <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowBasket(false) }}>
        <aside className="basket-drawer" aria-label="Your basket">
          <div className="drawer-header"><div><p className="eyebrow">YOUR SHOPPING LIST</p><h2>My basket <span>{basketCount} items</span></h2></div><button className="icon-button" onClick={() => setShowBasket(false)} aria-label="Close basket"><X size={19} /></button></div>
          <div className="basket-items">
            {basketItems.length ? basketItems.map((product) => <div className="basket-line" key={product.id}><img src={product.image} alt="" /><div className="basket-line-info"><strong>{product.name}</strong><small>{money(product.price)} / {product.unit}</small><div className="quantity-control"><button onClick={() => updateQuantity(product.id, -1)} aria-label="Decrease"><Minus size={12} /></button><strong>{basket[product.id]}</strong><button onClick={() => updateQuantity(product.id, 1)} aria-label="Increase"><Plus size={12} /></button></div></div><div className="basket-line-end"><strong>{money(product.price * basket[product.id])}</strong><button aria-label="Remove item" onClick={() => setBasket((current) => { const next = { ...current }; delete next[product.id]; return next })}><Trash2 size={14} /></button></div></div>) : <div className="basket-empty"><ShoppingBasket size={30} /><strong>Your basket is waiting</strong><p>Add a few essentials to get started.</p></div>}
          </div>
          <div className="drawer-summary"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p>Prices shown are sample data for this demonstration. Delivery and final store pricing are not included.</p><button disabled={!basketCount} onClick={() => alert('This is a demonstration basket. Retailer checkout will be connected in a later phase.')}>Continue to retailer <ArrowRight size={16} /></button><button className="continue-shopping" onClick={() => setShowBasket(false)}>Continue shopping</button></div>
        </aside>
      </div>}
    </div>
  )
}