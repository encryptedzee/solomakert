import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,Check,CheckCircle2,Search,ShoppingBasket,Wallet,CookingPot,ClipboardList,Pause,Play,Store,ShieldCheck,Repeat,ScanLine,Minus,Plus,X,ChevronRight} from 'lucide-react';
import {goals,ProductPhoto} from './Brand';
import {buildBasket,getNeeds,money,parseShoppingIntent,recipes,total,validBudget} from './engine';
import type {Catalogue,Goal,ShoppingIntent} from './engine';

export type HomePlan={goal:Goal;budget:number;people:number;days:number;recipes:string[]};
type Media={market:string;ingredients:string;shopper:string;video:string|null};
const fallback:Media={market:'/approved-assets/hero-produce.webp',ingredients:'/approved-assets/product-tomatoes.webp',shopper:'/approved-assets/hero-produce.webp',video:null};
const scenes=[
 {key:'ingredients' as const,label:'FROM YOUR KITCHEN',caption:'The good things you make.',alt:'Fresh ingredients being prepared in a kitchen'},
 {key:'market' as const,label:'THE WEEKLY SHOP',caption:'The essentials you bring home.',alt:'Fresh produce in a shopping basket'},
 {key:'shopper' as const,label:'MAKE IT YOURS',caption:'The little choices that add up.',alt:'A shopper choosing fresh produce'}
];
const examples=[
 {label:'Weekly groceries',text:'TZS 50,000 for 4 people for 7 days',icon:ShoppingBasket},
 {label:'Plan a meal',text:'Plan meals for 4 people with TZS 30,000',icon:CookingPot},
 {label:'My own list',text:'My own shopping list with TZS 25,000',icon:ClipboardList}
];
function useMedia(){
 const [media,setMedia]=useState<Media>(fallback);
 useEffect(()=>{const ctl=new AbortController();fetch('/media/manifest.json',{signal:ctl.signal}).then(r=>r.ok?r.json():null).then((m:Media|null)=>{if(m&&typeof m.market==='string'&&typeof m.ingredients==='string'&&typeof m.shopper==='string')setMedia(m)}).catch(()=>{});return()=>ctl.abort()},[]);
 return media;
}
function useReducedMotion(){
 const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{const q=window.matchMedia('(prefers-reduced-motion: reduce)');const sync=()=>setReduced(q.matches);q.addEventListener('change',sync);return()=>q.removeEventListener('change',sync)},[]);
 return reduced;
}
export function Landing({start,openBasket,retailer,repeat,hasSaved,catalogue}:{start:(g?:Goal,prefill?:ShoppingIntent,selected?:string[])=>void;openBasket:(p:HomePlan)=>void;retailer:()=>void;repeat:()=>void;hasSaved:boolean;catalogue:Catalogue}){
 const media=useMedia(),reduced=useReducedMotion();
 const [scene,setScene]=useState(0),[paused,setPaused]=useState(false),[visible,setVisible]=useState(true),[pageVisible,setPageVisible]=useState(true);
 const [typed,setTyped]=useState(examples[0].text),[prompt,setPrompt]=useState(''),[filmOpen,setFilmOpen]=useState(false),[videoFailed,setVideoFailed]=useState(false);
 const [plan,setPlan]=useState<HomePlan>({goal:'essentials',budget:50000,people:4,days:7,recipes:['rice-beans']});
 const [budgetInput,setBudgetInput]=useState('50000');
 const visual=useRef<HTMLElement>(null),input=useRef<HTMLInputElement>(null),video=useRef<HTMLVideoElement>(null),previousScene=useRef(0),live=useRef<HTMLElement>(null);
 const active=!paused&&!reduced&&visible&&pageVisible&&!filmOpen;
 useEffect(()=>{const obs=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.12});if(visual.current)obs.observe(visual.current);const onVisibility=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',onVisibility);return()=>{obs.disconnect();document.removeEventListener('visibilitychange',onVisibility)}},[]);
 useEffect(()=>{if(!active)return;const t=window.setInterval(()=>setScene(i=>(i+1)%scenes.length),8200);return()=>window.clearInterval(t)},[active,scene]);
 useEffect(()=>{const next=examples[scene].text;if(!active||previousScene.current===scene){setTyped(next);previousScene.current=scene;return}previousScene.current=scene;let n=0;setTyped('');const t=window.setInterval(()=>{n++;setTyped(next.slice(0,n));if(n>=next.length)window.clearInterval(t)},31);return()=>window.clearInterval(t)},[scene,active]);
 useEffect(()=>{if(!filmOpen||!pageVisible)video.current?.pause()},[filmOpen,pageVisible]);
 function changePrompt(text:string){setPrompt(text);if(!text.trim())return;const p=parseShoppingIntent(text);setPlan(old=>({...old,goal:p.goal,budget:p.budget??old.budget,people:p.people??old.people,days:p.days??old.days}));if(p.budget!==undefined)setBudgetInput(String(p.budget))}
 function patch(next:Partial<HomePlan>){setPrompt('');setPlan(p=>({...p,...next}));if(next.budget!==undefined)setBudgetInput(String(next.budget))}
 function changeBudget(text:string){setPrompt('');setBudgetInput(text);const n=Number(text);if(validBudget(n))setPlan(p=>({...p,budget:n}))}
 const budgetOK=validBudget(Number(budgetInput))&&Number(budgetInput)===plan.budget;
 const wanted=useMemo(()=>getNeeds(plan.goal,plan.people,plan.days,plan.recipes),[plan]);
 const result=useMemo(()=>buildBasket(wanted,catalogue.products,plan.budget),[wanted,catalogue,plan.budget]);
 const sum=total(result.lines,catalogue.products),index=useMemo(()=>new Map(catalogue.products.map(p=>[p.id,p])),[catalogue]);
 const filled=result.lines.reduce((n,l)=>n+l.qty,0);
 const inBudget=Math.max(0,plan.budget-sum);
 function submit(){if(!budgetOK)return;start(plan.goal,{goal:plan.goal,budget:plan.budget,people:plan.people,days:plan.days},plan.recipes)}
 const image=(key:keyof Omit<Media,'video'>,alt:string,cls?:string,loading:'eager'|'lazy'='lazy')=><img className={cls} src={media[key]} alt={alt} loading={loading} decoding="async" onError={e=>{if(!e.currentTarget.src.endsWith(fallback[key]))e.currentTarget.src=fallback[key]}}/>;
 return <div className="landing harvest-landing">
 <section className="harvest-hero" aria-labelledby="landing-title">
   <div className="harvest-copy">
    <div className="harvest-eyebrow"><span className="harvest-sun"/> EVERYDAY SHOPPING, MADE THOUGHTFUL.</div>
    <h1 id="landing-title">Good food.<br/><em>Better shopping.</em></h1>
    <p className="harvest-lead">Start with a meal, a budget or the things your home needs. We'll help you turn it into a basket you can take to the store.</p>
    <form className="harvest-form" onSubmit={e=>{e.preventDefault();submit()}}>
     <label htmlFor="shopping-intent">What are you shopping for?</label>
     <div className="harvest-search"><Search size={23} strokeWidth={1.7}/><input ref={input} id="shopping-intent" aria-label="Describe your shopping plan" maxLength={180} value={prompt} onChange={e=>changePrompt(e.target.value)} placeholder={typed||'Describe your shopping plan'}/>{prompt&&<button className="harvest-clear" type="button" aria-label="Clear shopping plan" onClick={()=>{setPrompt('');input.current?.focus()}}><X size={18}/></button>}<button className="harvest-start" type="submit" disabled={!budgetOK}>Start <ArrowRight size={19}/></button></div>
     <div className="harvest-chips">{examples.map(e=><button type="button" key={e.label} onClick={()=>{changePrompt(e.text);input.current?.focus()}}><e.icon size={15}/>{e.label}</button>)}</div>
    </form>
    <div className="harvest-trust"><span><CheckCircle2 size={16}/> No account needed</span><span><CheckCircle2 size={16}/> Pay at your store</span></div>
    {hasSaved&&<button className="text-link harvest-repeat" onClick={repeat}><Repeat size={16}/> Repeat previous shopping</button>}
   </div>
   <div className="harvest-visual-wrap">
    <section className="harvest-visual" ref={visual} aria-label="Everyday shopping stories">
     <div className="harvest-photo-main">
      {scenes.map((s,i)=><div key={s.key} aria-hidden={scene!==i} className={'harvest-frame'+(scene===i?' is-current':'')+(active?' playing':'')}>{image(s.key,s.alt,undefined,i===0?'eager':'lazy')}</div>)}
      <div className="harvest-photo-shade"/>
      <div className="harvest-photo-top"><span><i/> THE GOOD SHOP</span><span>0{scene+1} / 03</span></div>
      <div className="harvest-photo-caption" key={scene}><span>{scenes[scene].label}</span><strong>{scenes[scene].caption}</strong></div>
     </div>
     <div className="harvest-photo-side">
      {scenes.filter((_,i)=>i!==scene).map(s=><button className="harvest-thumb" key={s.key} onClick={()=>setScene(scenes.indexOf(s))} aria-label={'View '+s.label.toLowerCase()}>{image(s.key,s.alt)}<span><ArrowUpRight size={17}/></span></button>)}
     </div>
    </section>
    <div className="harvest-media-footer"><div className="harvest-scene-select" aria-label="Choose shopping scene">{scenes.map((s,i)=><button key={s.key} aria-label={'Show '+s.label.toLowerCase()} aria-pressed={scene===i} onClick={()=>setScene(i)}><i className={scene===i?'selected':''}/></button>)}{!reduced&&<button className="harvest-motion" aria-label={paused?'Play visual motion':'Pause visual motion'} title={paused?'Play motion':'Pause motion'} onClick={()=>setPaused(p=>!p)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>}</div><button className="harvest-live-link" onClick={()=>live.current?.scrollIntoView({behavior:reduced?'auto':'smooth'})}>See your basket take shape <ArrowRight size={16}/></button></div>
   </div>
 </section>
 <section className="living-basket" ref={live} id="how-it-works">
  <div className="living-head"><div><span className="living-kicker"><span/> THE LIVING BASKET</span><h2>See your next shop come together.</h2><p>Change your plan and watch the basket adapt.</p></div><span className="living-source"><Store size={15}/>{catalogue.source==='sample'?'Sample catalogue · illustrative prices':'Imported catalogue · unverified prices'}</span></div>
  <div className="living-layout">
   <div className="living-controls">
    <div className="living-tabs" aria-label="Shopping purpose">{([{id:'essentials',label:'Weekly shop',icon:ShoppingBasket},{id:'meals',label:'A meal',icon:CookingPot},{id:'custom',label:'My list',icon:ClipboardList}] as const).map(g=><button key={g.id} aria-pressed={plan.goal===g.id} className={plan.goal===g.id?'active':''} onClick={()=>patch({goal:g.id})}><g.icon size={17}/><span>{g.label}</span></button>)}</div>
    <label className="living-label" htmlFor="living-budget">Your spending limit</label>
    <div className="living-budget-field"><span>TZS</span><input id="living-budget" aria-label="Live basket budget" type="number" inputMode="numeric" min="1000" max="10000000" step="1" value={budgetInput} onChange={e=>changeBudget(e.target.value)} aria-invalid={!budgetOK}/></div>
    <div className="living-presets">{[30000,50000,100000].map(n=><button className={plan.budget===n&&budgetOK?'active':''} key={n} onClick={()=>patch({budget:n})}>{n.toLocaleString('en-GB')}</button>)}</div>
    {plan.goal!=='custom'&&<div className="living-person-grid"><div><span className="living-label">People</span><div className="living-counter"><button aria-label="Decrease preview people" disabled={plan.people<=1} onClick={()=>patch({people:Math.max(1,plan.people-1)})}><Minus size={16}/></button><b>{plan.people}</b><button aria-label="Increase preview people" disabled={plan.people>=12} onClick={()=>patch({people:Math.min(12,plan.people+1)})}><Plus size={16}/></button></div></div>{plan.goal==='essentials'&&<div><label className="living-label" htmlFor="living-days">Days</label><select id="living-days" value={plan.days} onChange={e=>patch({days:Number(e.target.value)})}>{[...new Set([3,7,14,30,plan.days])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{n} days</option>)}</select></div>}</div>}
    {plan.goal==='meals'&&<div className="living-recipes"><span className="living-label">Choose a meal</span>{recipes.map(r=><button key={r.id} aria-pressed={plan.recipes.includes(r.id)} onClick={()=>patch({recipes:[r.id]})}>{r.name}{plan.recipes.includes(r.id)&&<Check size={15}/>}</button>)}</div>}
    {!budgetOK&&<p className="living-error" role="alert">Enter a whole TZS amount from 1,000 to 10,000,000.</p>}
   </div>
   <div className="living-result">
    <div className="living-result-top"><div><span>Estimated basket</span><strong className="living-total" data-testid="living-total" aria-live="polite">{budgetOK?money(sum):'—'}</strong></div><div className="living-balance"><Wallet size={18}/><div><small>Budget remaining</small><b>{budgetOK?money(inBudget):'—'}</b></div></div></div>
    <div className="living-progress" role="progressbar" aria-label="Preview budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={budgetOK?Math.round(sum/plan.budget*100):0}><span style={{width:(budgetOK?Math.min(100,sum/plan.budget*100):0)+'%'}}/></div>
    <div className="living-products" aria-label="Suggested products">
     {budgetOK&&result.lines.slice(0,4).map((line,i)=>{const p=index.get(line.id);if(!p)return null;return <div className="living-product" key={line.id+'-'+line.qty} style={{animationDelay:(i*65)+'ms'}}><div className="living-product-image"><ProductPhoto product={p}/><span>×{line.qty}</span></div><strong>{p.name}</strong><small>{p.pack} {p.unit} · {money(p.price*line.qty)}</small></div>})}
     {(!budgetOK||!result.lines.length)&&<div className="living-empty"><ShoppingBasket size={33} strokeWidth={1.5}/><div><b>{plan.goal==='custom'?'A blank basket, ready for you.':!budgetOK?'Enter your budget to preview.':'No products fit these needs yet.'}</b><small>{plan.goal==='custom'?'Open the catalogue and choose your own products.':'Change your plan or spending limit.'}</small></div></div>}
    </div>
    <div className="living-result-footer"><div><b>{budgetOK?filled:0} packs · {budgetOK?result.lines.length:0} products</b><small>{!budgetOK?'Set a valid budget to continue.':result.gaps.length?result.gaps.length+' needs not fully covered · review before shopping':'Estimated quantities and prices, review before shopping.'}</small></div><button className="primary" disabled={!budgetOK} onClick={()=>openBasket(plan)}>{plan.goal==='custom'?'Choose products':'Review this basket'} <ArrowRight size={19}/></button></div>
   </div>
  </div>
 </section>
 <section className="harvest-paths">
  <div className="harvest-section-head"><div><span>FIND YOUR OWN RHYTHM</span><h2>Different days. Different baskets.</h2></div><p>Choose the way you want to shop.</p></div>
  <div className="harvest-goals">{goals.map((g,i)=>{const key=(['market','ingredients','shopper'] as const)[i];return <button className="harvest-goal" key={g.id} onClick={()=>start(g.id)}><div className="harvest-goal-photo">{image(key,g.title)}<span>0{i+1} / {g.tag}</span></div><div className="harvest-goal-copy"><span><g.icon size={22} strokeWidth={1.7}/></span><div><b>{g.title}</b><small>{g.desc}</small></div><ChevronRight size={20}/></div></button>})}</div>
 </section>
 {media.video&&!videoFailed&&<section className="harvest-film"><div className="harvest-film-title"><span><Play size={18} fill="currentColor"/></span><div><b>Little moments at the market</b><small>A short film about the everyday shop.</small></div></div><button className="outline" aria-expanded={filmOpen} onClick={()=>setFilmOpen(v=>!v)}>{filmOpen?'Close film':'Watch film'}{filmOpen?<X size={16}/>:<Play size={16}/>}</button>{filmOpen&&<div className="harvest-film-player"><video ref={video} src={media.video} muted playsInline controls autoPlay={!reduced&&!paused} preload="metadata" onError={()=>{setFilmOpen(false);setVideoFailed(true)}}/></div>}</section>}
 <section className="harvest-business"><div className="harvest-business-main"><span>SOLO BASKET FOR BUSINESS</span><h2>Good shopping starts with a good store.</h2><p>Help your customers plan, discover and shop your catalogue. Keep the checkout and operations you already use.</p><button className="primary" onClick={retailer}>Explore retailer tools <ArrowUpRight size={19}/></button></div><div className="harvest-business-list"><div><Store/><span><b>Bring your catalogue.</b><small>Start with authorized products and prices.</small></span></div><div><ShieldCheck/><span><b>Keep your checkout.</b><small>Customers pay at your store as usual.</small></span></div><div><ScanLine/><span><b>Measure a real pilot.</b><small>Validate customer adoption with your team.</small></span></div></div></section>
 <p className="media-credit">Shopping imagery and film: <a href="https://www.pexels.com/" target="_blank" rel="noreferrer">Pexels</a> · <a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">Media license</a></p>
 </div>
}
