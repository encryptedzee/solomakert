import {useMemo,useState} from 'react';
import {ArrowRight,ArrowUpRight,ShoppingBasket,Wallet,ClipboardList,CookingPot,CheckCircle2,Store,Search,Upload,Check,Layers3,Package,ChevronLeft,ChevronRight,ShieldCheck,BarChart3,Repeat,ScanLine} from 'lucide-react';
import type {Catalogue,Goal,Product} from './engine';
import {labels,money} from './engine';
import {sample} from './catalogue';
export const goals=[{id:'essentials' as const,title:'Stock up at home',desc:'Build a plan for your household, your budget and your week.',icon:ShoppingBasket,tag:'HOUSEHOLD SHOPPING',className:'essential'},{id:'meals' as const,title:'Cook something good',desc:'Pick meals and turn the ingredients into a shopping list.',icon:CookingPot,tag:'MEAL PLANNING',className:'meal'},{id:'custom' as const,title:'My own shopping list',desc:'Choose products yourself and keep track of every shilling.',icon:ClipboardList,tag:'YOUR OWN LIST',className:'custom'}];
export function Logo(){return <span className="brand-lockup"><span className="brand-icon"><ShoppingBasket size={23} strokeWidth={2.1}/><i/></span><span className="brand-word">solo<span>basket</span><i>.</i></span></span>}
export function ProductPhoto({product}:{product:Product}){return <div className="product-photo">{product.image?<img src={product.image} alt="" loading="lazy"/>:<Package size={27} strokeWidth={1.35}/>}</div>}
export function Landing({start,retailer,repeat,hasSaved}:{start:(g?:Goal)=>void;retailer:()=>void;repeat:()=>void;hasSaved:boolean}){
 const picks=sample.products.filter(p=>['r1','e6','t1'].includes(p.id));
 const estimate=picks.reduce((s,p)=>s+p.price,0);
 return <div className="landing">
 <section className="landing-hero">
  <div className="hero-copy"><span className="eyebrow"><span className="dot"/> SHOPPING, REIMAGINED.</span>
   <h1>Good shopping.<br/><em>Better planned.</em></h1>
   <p className="hero-lead">Turn everyday needs into a thoughtful shopping list. Plan your meals, set your budget and make every shilling count.</p>
   <div className="hero-actions"><button className="primary hero-cta" onClick={()=>start()}>Build your basket <ArrowRight size={19}/></button><a className="text-link" href="#how-it-works">See how it works <ArrowUpRight size={16}/></a></div>
   <div className="hero-proof"><span><CheckCircle2 size={16}/> No sign-up needed</span><span><CheckCircle2 size={16}/> Shop at your own pace</span></div>
   {hasSaved&&<button className="text-link repeat-home" onClick={repeat}><Repeat size={16}/> Repeat previous shopping</button>}
  </div>
  <div className="hero-art" aria-label="Illustrative shopping basket preview">
   <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-label"><span/> A LITTLE PLANNING GOES A LONG WAY.</div>
   <div className="hero-preview">
    <div className="preview-top"><span className="preview-logo"><ShoppingBasket size={21}/></span><div><strong>My weekly basket</strong><small>Illustrative shopping plan</small></div><span className="preview-menu">···</span></div>
    <div className="preview-budget"><div><small>Estimated total</small><strong>{money(estimate)}</strong></div><span><Wallet size={15}/> Budget {money(30000)}</span></div>
    <div className="preview-track"><i style={{width:estimate/30000*100+'%'}}/></div>
    <div className="preview-products">{picks.map(p=><div className="preview-product" key={p.id}><ProductPhoto product={p}/><span><b>{p.name}</b><small>{p.pack} {p.unit}</small></span><strong>{money(p.price)}</strong><Check size={16}/></div>)}</div>
    <div className="preview-footer"><span>3 selected products</span><b>Within budget <CheckCircle2 size={15}/></b></div>
   </div>
   <div className="art-note"><span><Wallet size={21}/></span><div><small>Room in your budget</small><b>{money(30000-estimate)}</b></div></div>
   <div className="art-caption">Illustration · sample product prices</div>
  </div>
 </section>
 <section className="value-strip"><div><Wallet/><span><b>Budget first</b><small>Stay in control of spending</small></span></div><div><Layers3/><span><b>Built around you</b><small>Plans for everyday needs</small></span></div><div><ScanLine/><span><b>Shop your way</b><small>Take your list to the store</small></span></div></section>
 <section className="landing-section" id="how-it-works"><div className="section-intro"><span className="eyebrow"><span className="dot"/> YOUR EVERYDAY SHOP</span><h2>Start with what matters.</h2><p>Three ways to make your next shopping trip simpler.</p></div><div className="landing-goals">{goals.map((g,i)=><button className={'landing-goal '+g.className} key={g.id} onClick={()=>start(g.id)}><span className="goal-art"><g.icon size={39} strokeWidth={1.3}/><i>0{i+1}</i></span><span className="goal-tag">{g.tag}</span><b>{g.title}</b><span className="goal-description">{g.desc}</span><span className="goal-arrow"><ArrowRight size={18}/></span></button>)}</div></section>
 <section className="partner-banner"><div><span className="eyebrow"><span className="dot"/> SOLO BASKET FOR BUSINESS</span><h2>Better shopping starts with your store.</h2><p>Connect your catalogue to a guided shopping experience, without replacing your existing checkout.</p><button className="primary" onClick={retailer}>Explore retailer tools <ArrowUpRight size={18}/></button></div><div className="partner-benefits"><div><Store/><span><b>Your products. Your prices.</b><small>Use an authorized catalogue.</small></span></div><div><ShieldCheck/><span><b>Your existing operations.</b><small>Customers pay at your checkout.</small></span></div><div><BarChart3/><span><b>A measurable pilot.</b><small>Evaluate adoption before expanding.</small></span></div></div></section>
 </div>
}
export function Retailer({catalogue,openImport,preview,reset}:{catalogue:Catalogue;openImport:()=>void;preview:()=>void;reset:()=>void}){
 const [search,setSearch]=useState(''),[stock,setStock]=useState('all'),[page,setPage]=useState(1);
 const products=catalogue.products;
 const stats=[{label:'Catalogue items',value:products.length,icon:Package},{label:'In stock',value:products.filter(p=>p.availability==='in_stock').length,icon:CheckCircle2},{label:'Stock unknown',value:products.filter(p=>p.availability==='unknown').length,icon:Layers3},{label:'Unavailable',value:products.filter(p=>p.availability==='out_of_stock').length,icon:Store}];
 const filtered=useMemo(()=>products.filter(p=>(stock==='all'||p.availability===stock)&&(p.name+' '+p.id+' '+labels[p.group]).toLowerCase().includes(search.toLowerCase())),[products,search,stock]);
 const pages=Math.max(1,Math.ceil(filtered.length/10)),current=Math.min(page,pages);
 const rows=filtered.slice((current-1)*10,current*10);
 return <section className="retailer-page">
 <div className="workspace-heading"><span className="eyebrow"><span className="dot"/> BUSINESS / CATALOGUE STUDIO</span><div className="workspace-title"><div><h1>Retailer studio</h1><p>Prepare your catalogue for a better customer shopping journey.</p></div><button className="primary" onClick={openImport}><Upload size={18}/> Import catalogue</button></div></div>
 <div className="retailer-notice"><ShieldCheck size={22}/><div><b>{catalogue.source==='sample'?'Explore with a sample catalogue':'Local catalogue preview'}</b><p>{catalogue.source==='sample'?'These example products and prices are illustrative, not a live supermarket feed.':'This catalogue is loaded in this browser only. It is not published or connected to your POS.'}</p></div><button className="outline" onClick={preview}>Preview shopper <ArrowUpRight size={16}/></button></div>
 <div className="retailer-stats">{stats.map(s=><div className="stat-card" key={s.label}><span><s.icon size={19}/></span><small>{s.label}</small><strong>{s.value.toLocaleString()}</strong></div>)}</div>
 <div className="panel catalogue-panel"><div className="table-heading"><div><h2>Product catalogue</h2><p>{catalogue.name}</p></div>{catalogue.source==='imported'&&<button className="text-link" onClick={()=>{setPage(1);setSearch('');setStock('all');reset()}}>Reset to sample</button>}</div>
 <div className="table-toolbar"><label className="search-field"><Search size={19}/><input aria-label="Search catalogue" placeholder="Search products or SKU" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label><select className="filter-select" aria-label="Stock filter" value={stock} onChange={e=>{setStock(e.target.value);setPage(1)}}><option value="all">All stock statuses</option><option value="in_stock">In stock</option><option value="unknown">Unknown</option><option value="out_of_stock">Unavailable</option></select></div>
 <div className="table-scroll"><table><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Pack</th><th className="numeric">Price (TZS)</th><th>Availability</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td><div className="table-product"><ProductPhoto product={p}/><b>{p.name}</b></div></td><td>{p.id}</td><td>{labels[p.group]}</td><td>{p.pack} {p.unit}</td><td className="numeric">{p.price.toLocaleString('en-GB')}</td><td><span className={'stock-label '+p.availability}><i/>{p.availability==='in_stock'?'In stock':p.availability==='unknown'?'Unknown':'Unavailable'}</span></td></tr>)}</tbody></table>{!rows.length&&<div className="empty-state"><Search size={28}/><b>No matching products</b><p>Try a different search or stock filter.</p></div>}</div>
 <div className="table-footer"><span>{filtered.length?(current-1)*10+1:0}–{Math.min(current*10,filtered.length)} of {filtered.length} products</span><div><button className="icon-button" aria-label="Previous page" disabled={current===1} onClick={()=>setPage(current-1)}><ChevronLeft size={19}/></button><span>{current} / {pages}</span><button className="icon-button" aria-label="Next page" disabled={current===pages} onClick={()=>setPage(current+1)}><ChevronRight size={19}/></button></div></div></div>
 <div className="business-next"><span className="business-next-icon"><Layers3 size={24}/></span><div><h3>From preview to connected store</h3><p>Live publishing, secure retailer access and branch-specific price feeds are enabled only after a partner agreement and backend setup.</p></div></div>
 </section>
}
