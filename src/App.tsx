import {useEffect,useMemo,useState} from 'react';
import AccountDialog from './components/AccountDialog';
import HouseholdDialog from './components/HouseholdDialog';
import {useShopperAccount} from './lib/useShopperAccount';
import {readBasketSnapshot,writeBasketSnapshot} from './lib/basketStorage';
import {ArrowRight,Bell,ChevronDown,ChevronRight,Heart,Leaf,Minus,Plus,Search,ShoppingBasket,Sparkles,Utensils,X,Trash2,ArrowDownUp,UserRound} from 'lucide-react';
type Product={id:number;name:string;detail:string;price:number;unit:string;category:string;image:string;badge?:string};
const products:Product[]=[
{id:1,name:'Fresh avocados',detail:'Ripe · locally sourced',price:2500,unit:'each',category:'Fresh produce',image:'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=640&auto=format&fit=crop&q=85',badge:'Popular'},
{id:2,name:'Farm eggs',detail:'Tray of 6 · Grade A',price:4200,unit:'6 pack',category:'Dairy & eggs',image:'https://images.unsplash.com/photo-1506976785307-8732e854ad03?w=640&auto=format&fit=crop&q=85'},
{id:3,name:'Whole milk',detail:'Fresh dairy · 1 litre',price:3200,unit:'1 litre',category:'Dairy & eggs',image:'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=640&auto=format&fit=crop&q=85'},
{id:4,name:'Sweet bananas',detail:'Naturally sweet · Bunch',price:1800,unit:'bunch',category:'Fresh produce',image:'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=640&auto=format&fit=crop&q=85',badge:'Good value'},
{id:5,name:'Rolled oats',detail:'Whole grain · 500g',price:6500,unit:'500g',category:'Pantry',image:'https://images.unsplash.com/photo-1614961233913-a5113a4a34ed?w=640&auto=format&fit=crop&q=85'},
{id:6,name:'Red tomatoes',detail:'Fresh · 1kg pack',price:2800,unit:'1kg',category:'Fresh produce',image:'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?w=640&auto=format&fit=crop&q=85'},
{id:7,name:'Long grain rice',detail:'Everyday staple · 1kg',price:3800,unit:'1kg',category:'Pantry',image:'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=640&auto=format&fit=crop&q=85'},
{id:8,name:'Baby spinach',detail:'Washed greens · 200g',price:2400,unit:'200g',category:'Fresh produce',image:'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=640&auto=format&fit=crop&q=85'}];
const money=(v:number)=>new Intl.NumberFormat('en-TZ',{style:'currency',currency:'TZS',maximumFractionDigits:0}).format(v);
export default function App(){
const [query,setQuery]=useState(''),[category,setCategory]=useState('All items'),[basket,setBasket]=useState<Record<number,number>>(()=>readBasketSnapshot()?.basket??{}),[saved,setSaved]=useState<number[]>([]),[showBasket,setShowBasket]=useState(false),[sort,setSort]=useState(false);
const [showAccount,setShowAccount]=useState(false),[showHousehold,setShowHousehold]=useState(false),[basketId,setBasketId]=useState<string|null>(null),[syncMessage,setSyncMessage]=useState('');
const [basketReady,setBasketReady]=useState(false),[snapshotOwnerId,setSnapshotOwnerId]=useState<string|null>(()=>readBasketSnapshot()?.ownerUserId??null);
const account=useShopperAccount();
const signedIn=Boolean(account.session?.user);
useEffect(()=>{if(signedIn&&!account.accountLoading&&!account.household)setShowHousehold(true);},[signedIn,account.accountLoading,account.household?.id]);
useEffect(()=>{
  if(account.accountLoading)return;
  if(!signedIn){
    if(snapshotOwnerId!==null){setBasket({});setBasketId(null);setSnapshotOwnerId(null);writeBasketSnapshot({ownerUserId:null,basket:{}});}
    setBasketReady(true);
    return;
  }
  if(!account.household||!account.session?.user)return;
  let cancelled=false;
  setBasketReady(false);
  account.restoreBasket(products).then(restored=>{
    if(cancelled||!restored)return;
    const snapshot=readBasketSnapshot();
    const belongsToGuest=snapshot?.ownerUserId===null;
    const belongsToThisAccount=snapshot?.ownerUserId===account.session!.user.id;
    const merged={...restored.basket};
    if(belongsToGuest){
      for(const [id,quantity] of Object.entries(snapshot?.basket??{})){
        const productId=Number(id);
        merged[productId]=(merged[productId]??0)+quantity;
      }
    }
    // A snapshot owned by another account is never imported into this account.
    if(!belongsToThisAccount&&!belongsToGuest&&snapshot?.ownerUserId){
      setSyncMessage('Loaded your saved account basket.');
    }
    setBasketId(restored.basketId);
    setBasket(merged);
    setBasketReady(true);
  }).catch(error=>{if(!cancelled){setSyncMessage(error instanceof Error?error.message:'Could not restore your basket.');setBasketReady(true);}});
  return()=>{cancelled=true;};
},[signedIn,account.accountLoading,account.household?.id,account.session?.user.id]);
useEffect(()=>{if(basketReady)writeBasketSnapshot({ownerUserId:snapshotOwnerId,basket});},[basket,basketReady,snapshotOwnerId]);
useEffect(()=>{
  if(!signedIn||!basketReady||!basketId||!account.session?.user)return;
  const userId=account.session.user.id;
  const timer=window.setTimeout(()=>{
    account.persistBasket(basketId,basket,products)
      .then(()=>{setSnapshotOwnerId(userId);setSyncMessage('Basket saved');})
      .catch(error=>setSyncMessage(error instanceof Error?error.message:'Could not save your basket.'));
  },450);
  return()=>window.clearTimeout(timer);
},[basket,basketId,basketReady,signedIn,account.session?.user.id]);

const filtered=useMemo(()=>{const list=products.filter(p=>(category==='All items'||p.category===category)&&(p.name.toLowerCase().includes(query.toLowerCase())||p.detail.toLowerCase().includes(query.toLowerCase())));return sort?[...list].sort((a,b)=>a.price-b.price):list},[category,query,sort]);
const basketItems=products.filter(p=>(basket[p.id]??0)>0),count=Object.values(basket).reduce((a,b)=>a+b,0),subtotal=basketItems.reduce((a,p)=>a+p.price*basket[p.id],0);
const qty=(id:number,d:number)=>setBasket(old=>{const next={...old,[id]:Math.max(0,(old[id]??0)+d)};if(!next[id])delete next[id];return next});
const toggleSaved=(id:number)=>setSaved(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
return <div className="app-shell"><aside className="sidebar"><a className="brand" href="#"><span className="brand-mark"><ShoppingBasket size={21}/></span>solo<span className="brand-light">basket</span></a><div className="store-switcher"><span className="store-avatar">S</span><span><b>Sample Market</b><small>Dar es Salaam · Demo</small></span><ChevronDown size={15}/></div><nav><label>YOUR SHOP</label><a className="nav-link active" href="#discover"><ShoppingBasket size={18}/>Discover</a><a className="nav-link" href="#meal-planner"><Utensils size={18}/>Meal planner <em>NEW</em></a><button className="nav-link" onClick={()=>setShowBasket(true)}><ShoppingBasket size={18}/>My basket <i>{count}</i></button><a className="nav-link" href="#saved"><Heart size={18}/>Saved items</a><hr/><label>YOUR SPACE</label><a className="nav-link" href="#household"><UserRound size={18}/>Household</a></nav><div className="sidebar-bottom"><div className="help-card"><Sparkles size={17}/><b>A smarter way to shop</b><p>Build a basket around your budget, meals and everyday needs.</p><a href="#meal-planner">Explore meal planning <ArrowRight size={13}/></a></div><div className="profile"><span>{signedIn?(account.session?.user.email?.slice(0,2).toUpperCase()||'SB'):'SB'}</span><div><b>{signedIn?(account.household?.display_name||'Your account'):'Welcome shopper'}</b><small>{signedIn?'Signed in':'Guest experience'}</small></div></div></div></aside>
<main className="main-content"><header className="topbar"><div className="breadcrumb">Shop <ChevronRight size={14}/> <b>Discover</b></div><div className="top-actions"><span className="demo-pill">● Sample catalogue</span><button className="account-top-button" onClick={()=>signedIn?setShowHousehold(true):setShowAccount(true)}>{signedIn?'My account':'Sign in'}</button><button className="icon-btn" aria-label="Notifications"><Bell size={18}/></button><button className="basket-btn" onClick={()=>setShowBasket(true)}><ShoppingBasket size={17}/> Basket <b>{count}</b></button></div></header>
<div className="page-wrap"><section className="welcome"><div><p className="eyebrow">TUESDAY, 1 DECEMBER</p><h1>Good morning. <span>Let's shop smarter.</span></h1><p>A little planning goes a long way. Find what you need and make every item count.</p></div><button className="household" onClick={()=>signedIn?setShowHousehold(true):setShowAccount(true)}><UserRound size={16}/><span><small>SHOPPING FOR</small><b>{account.household?.display_name||'Set up household'}</b></span><ChevronDown size={14}/></button></section>
<section className="hero" id="meal-planner"><div className="hero-copy"><span className="kicker"><Sparkles size={13}/> YOUR WEEK, WELL PLANNED</span><h2>Good meals.<br/>A basket that makes sense.</h2><p>Tell us what you're cooking and we'll help bring the right ingredients together.</p><button onClick={()=>document.getElementById('product-search')?.focus()}>Start with your meals <ArrowRight size={16}/></button></div><div className="hero-photo"><img src="https://images.unsplash.com/photo-1547592180-85f173990554?w=900&auto=format&fit=crop&q=90" alt="Fresh meal ingredients"/><div className="floating-note"><Leaf size={16}/><span><b>Less guesswork</b><small>More thoughtful baskets</small></span></div></div></section>
<section className="value-row"><div><Leaf/><span><b>Shop with purpose</b><small>Choose what your home needs</small></span></div><div><Sparkles/><span><b>Make your budget work</b><small>See your basket as it grows</small></span></div><div><Utensils/><span><b>Plan around meals</b><small>Keep ingredients together</small></span></div></section>
<section className="products-section"><div className="section-head"><div><p className="eyebrow">THE EVERYDAY EDIT</p><h2>Find your essentials</h2><p>Explore the sample catalogue and add what you need.</p></div><button className="text-action" onClick={()=>{setCategory('All items');setQuery('')}}>View all products <ArrowRight size={15}/></button></div><div className="toolbar"><div className="tabs">{['All items','Fresh produce','Dairy & eggs','Pantry'].map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="tools"><label className="search"><Search size={16}/><input id="product-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products..."/></label><button className="sort" onClick={()=>setSort(x=>!x)}><ArrowDownUp size={14}/>{sort?'Price: low to high':'Featured'}</button></div></div><div className="product-grid">{filtered.map(p=><article className="product-card" key={p.id}><div className="product-image"><img src={p.image} alt={p.name} loading="lazy"/>{p.badge&&<span className="badge">{p.badge}</span>}<button className={saved.includes(p.id)?'heart saved':'heart'} aria-label="Save product" onClick={()=>toggleSaved(p.id)}><Heart size={17} fill={saved.includes(p.id)?'currentColor':'none'}/></button></div><div className="product-info"><small>{p.category}</small><h3>{p.name}</h3><p>{p.detail}</p><div className="buy-row"><div><b>{money(p.price)}</b><small> / {p.unit}</small></div>{basket[p.id]?<div className="quantity"><button onClick={()=>qty(p.id,-1)} aria-label="Decrease"><Minus size={13}/></button><b>{basket[p.id]}</b><button onClick={()=>qty(p.id,1)} aria-label="Increase"><Plus size={13}/></button></div>:<button className="add" onClick={()=>qty(p.id,1)}><Plus size={14}/> Add</button>}</div></div></article>)}</div>{!filtered.length&&<div className="empty"><Search/><b>No products found</b><p>Try another search or category.</p><button onClick={()=>{setQuery('');setCategory('All items')}}>Clear filters</button></div>}</section><footer><span>© 2026 Solo Basket</span><span>{signedIn?'Account connected · Sample catalogue':'Demonstration experience · Sample prices'}</span></footer></div></main>
{showBasket&&<div className="backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowBasket(false)}}><aside className="drawer"><div className="drawer-head"><div><p className="eyebrow">YOUR SHOPPING LIST</p><h2>My basket <small>{count} items</small></h2></div><button className="icon-btn" onClick={()=>setShowBasket(false)} aria-label="Close"><X/></button></div><div className="basket-lines">{basketItems.length?basketItems.map(p=><div className="basket-line" key={p.id}><img src={p.image} alt=""/><div className="line-info"><b>{p.name}</b><small>{money(p.price)} / {p.unit}</small><div className="quantity"><button onClick={()=>qty(p.id,-1)}><Minus size={12}/></button><b>{basket[p.id]}</b><button onClick={()=>qty(p.id,1)}><Plus size={12}/></button></div></div><div className="line-end"><b>{money(p.price*basket[p.id])}</b><button aria-label="Remove item" onClick={()=>setBasket(old=>{const n={...old};delete n[p.id];return n})}><Trash2 size={14}/></button></div></div>):<div className="empty-basket"><ShoppingBasket size={30}/><b>Your basket is waiting</b><p>Add a few essentials to get started.</p></div>}</div><div className="drawer-foot"><div><span>Subtotal</span><b>{money(subtotal)}</b></div><p>Sample prices only. Delivery and final store pricing are not included.</p><button disabled={!count} onClick={()=>window.alert('This is a demonstration basket. Retailer checkout will be connected in a later phase.')}>Continue to retailer <ArrowRight size={16}/></button><button className="continue" onClick={()=>setShowBasket(false)}>Continue shopping</button></div></aside></div>}
{showAccount&&<AccountDialog onClose={()=>setShowAccount(false)} onSignIn={account.signIn} onSignUp={account.signUp}/>}
{showHousehold&&<HouseholdDialog initialHousehold={account.household} initialPreferences={account.householdPreferences} onClose={()=>setShowHousehold(false)} onSave={async input=>{await account.saveHousehold(input);const restored=await account.restoreBasket(products);if(restored){setBasketId(restored.basketId);setBasket(restored.basket);}setSyncMessage('Household and basket are saved');}}/>}
{account.accountError&&<div className="sync-notice" role="alert">{account.accountError}</div>}
{syncMessage&&<div className="sync-notice" role="status">{syncMessage}</div>}
</div>}
