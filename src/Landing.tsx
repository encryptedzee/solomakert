import {useEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,CheckCircle2,Search,ShoppingBasket,Wallet,CookingPot,ClipboardList,Pause,Play,Store,ShieldCheck,BarChart3,Repeat,ChevronRight,ScanLine} from 'lucide-react';
import {goals} from './Brand';
import {parseShoppingIntent} from './engine';
import type {Goal,ShoppingIntent} from './engine';

type Media = {market:string;ingredients:string;shopper:string;video:string|null};
const fallback:Media={market:'/approved-assets/hero-produce.webp',ingredients:'/approved-assets/product-tomatoes.webp',shopper:'/approved-assets/hero-produce.webp',video:null};
const stories=[
 {label:'THE WEEKLY SHOP',phrase:'Plan what you need.',caption:'From the market to your home.',key:'market' as const,alt:'Fresh vegetables in a grocery basket'},
 {label:'FROM YOUR KITCHEN',phrase:'Cook what you love.',caption:'Good meals begin with good ingredients.',key:'ingredients' as const,alt:'Hands preparing vegetables in a kitchen'},
 {label:'MAKE IT YOURS',phrase:'Find what fits.',caption:'A little more control over every shop.',key:'shopper' as const,alt:'A shopper browsing the produce aisle'},
];
const examples=[{label:'Groceries for the week',text:'TZS 50,000 for 4 people for 7 days',icon:ShoppingBasket},{label:'Plan my meals',text:'Plan meals for 4 people with TZS 30,000',icon:CookingPot},{label:'Make my own list',text:'My own shopping list with TZS 25,000',icon:ClipboardList}];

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
export function Landing({start,retailer,repeat,hasSaved}:{start:(g?:Goal,prefill?:ShoppingIntent)=>void;retailer:()=>void;repeat:()=>void;hasSaved:boolean}){
 const media=useMedia(),reduced=useReducedMotion();
 const [scene,setScene]=useState(0),[paused,setPaused]=useState(false),[visible,setVisible]=useState(true),[pageVisible,setPageVisible]=useState(true),[typed,setTyped]=useState(stories[0].phrase),[prompt,setPrompt]=useState(''),[videoFailed,setVideoFailed]=useState(false);
 const film=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null);
 const active=!paused&&!reduced&&visible&&pageVisible;
 useEffect(()=>{const obs=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.12});if(film.current)obs.observe(film.current);const onVisibility=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',onVisibility);return()=>{obs.disconnect();document.removeEventListener('visibilitychange',onVisibility)}},[]);
 useEffect(()=>{if(!active)return;const timer=window.setInterval(()=>setScene(i=>(i+1)%stories.length),7600);return()=>window.clearInterval(timer)},[active,scene]);
 useEffect(()=>{const phrase=stories[scene].phrase;if(!active){setTyped(phrase);return}setTyped('');let i=0;const timer=window.setInterval(()=>{i++;setTyped(phrase.slice(0,i));if(i>=phrase.length)window.clearInterval(timer)},46);return()=>window.clearInterval(timer)},[scene,active]);
 useEffect(()=>{const v=video.current;if(!v)return;if(active&&scene===0){v.play().catch(()=>{})}else v.pause()},[active,scene,media.video]);
 const submit=()=>{const result=parseShoppingIntent(prompt);start(result.goal,result)};
 return <div className="landing motion-landing">
 <section className="cinema-hero" aria-labelledby="landing-title">
 <div className="cinema-copy">
 <div className="cinema-kicker"><span/> A NEW WAY TO SHOP <i/> MADE FOR EVERYDAY LIFE</div>
 <h1 id="landing-title">Make every<br/>shop <em>count.</em></h1>
 <div className="typed-headline" aria-hidden="true"><span>{typed}</span><i className={active?'typing-cursor':''}/></div>
 <p className="cinema-lead">From what you want to cook to what you can afford. A little planning makes every trip to the store feel better.</p>
 <form className="intent-form" onSubmit={e=>{e.preventDefault();submit()}}>
 <label htmlFor="shopping-intent">What are you shopping for?</label>
 <div className="intent-field"><Search size={21}/><input id="shopping-intent" aria-label="Describe your shopping plan" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={180} placeholder="e.g. TZS 50,000 for 4 people for 7 days"/><button type="submit"><span>Start</span><ArrowRight size={19}/></button></div>
 <div className="intent-help">Try a budget, number of people or days. We'll prefill your plan.</div>
 </form>
 <div className="intent-examples">{examples.map(e=><button key={e.label} onClick={()=>setPrompt(e.text)}><e.icon size={15}/>{e.label}</button>)}</div>
 <div className="cinema-actions"><button className="cinema-link" onClick={()=>start()}>Build your basket <ArrowUpRight size={16}/></button><span>•</span><span><CheckCircle2 size={15}/> No sign-up needed</span></div>
 {hasSaved&&<button className="cinema-link repeat-home" onClick={repeat}><Repeat size={16}/> Repeat previous shopping</button>}
 </div>
 <div className="cinema-film" ref={film}>
 {stories.map((s,i)=><div key={s.key} className={'film-frame '+(i===scene?'is-current':'')+(active?' is-playing':'')} aria-hidden={i!==scene}><img src={media[s.key]} alt={s.alt} loading={i===0?'eager':'lazy'} decoding="async" onError={e=>{if(!e.currentTarget.src.endsWith(fallback[s.key]))e.currentTarget.src=fallback[s.key]}}/>{i===0&&media.video&&!videoFailed&&!reduced&&<video ref={video} src={media.video} muted playsInline loop preload="metadata" onError={()=>setVideoFailed(true)} aria-hidden="true"/>}</div>)}
 <div className="film-shade"/>
 <div className="film-top"><span><span className="live-dot"/> THE SOLO BASKET WAY</span><span className="film-index">0{scene+1} / 0{stories.length}</span></div>
 <div className="film-bottom">
 <div className="film-caption" key={scene}><span>{stories[scene].label}</span><strong>{stories[scene].caption}</strong></div>
 <div className="film-controls"><div className="film-pagination" aria-label="Choose a shopping scene">{stories.map((s,i)=><button key={s.key} aria-label={'Show '+s.label.toLowerCase()} aria-pressed={scene===i} onClick={()=>setScene(i)}><span className={i===scene?'selected':''}/></button>)}</div>{!reduced&&<button className="motion-toggle" onClick={()=>setPaused(p=>!p)} aria-label={paused?'Play visual motion':'Pause visual motion'} title={paused?'Play motion':'Pause motion'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}</div>
 </div>
 </div>
 </section>
 <section className="motion-benefits"><div><Wallet size={23}/><span><b>Your budget. Your rules.</b><small>Know your estimated spend before shopping.</small></span></div><div><CookingPot size={23}/><span><b>Meals into ingredients.</b><small>Build a list around what you want to cook.</small></span></div><div><ScanLine size={23}/><span><b>Go to the store prepared.</b><small>Take a list, check items off, pay as usual.</small></span></div></section>
 <section className="landing-section story-section" id="how-it-works"><div className="story-intro"><div><span className="eyebrow"><span className="dot"/> THE WAY YOU SHOP</span><h2>Life isn't one shopping list.</h2></div><p>Different days, different needs. Start wherever you are.</p></div><div className="photo-goals">{goals.map((g,i)=>{const imageKey=(['market','ingredients','shopper'] as const)[i];return <button className="photo-goal" key={g.id} onClick={()=>start(g.id)}><div className="goal-photo"><img src={media[imageKey]} alt="" loading="lazy" onError={e=>{if(!e.currentTarget.src.endsWith(fallback[imageKey]))e.currentTarget.src=fallback[imageKey]}}/><span>0{i+1} / {g.tag}</span></div><div className="photo-goal-copy"><span className="photo-goal-icon"><g.icon size={21} strokeWidth={1.8}/></span><div><b>{g.title}</b><small>{g.desc}</small></div><ChevronRight size={19}/></div></button>})}</div></section>
 <section className="partner-banner cinema-partner"><div><span className="eyebrow"><span className="dot"/> SOLO BASKET FOR BUSINESS</span><h2>Better shopping begins with your store.</h2><p>Help customers discover what they need and plan what they spend. Connect your existing catalogue without replacing your checkout.</p><button className="primary" onClick={retailer}>Explore retailer tools <ArrowUpRight size={18}/></button></div><div className="partner-benefits"><div><Store/><span><b>Your products. Your prices.</b><small>Use an authorized catalogue.</small></span></div><div><ShieldCheck/><span><b>Keep your existing operations.</b><small>Customers pay at your checkout.</small></span></div><div><BarChart3/><span><b>Test and measure.</b><small>Evaluate a real pilot before expansion.</small></span></div></div></section>
 <div className="media-credit">Imagery and motion: <a href="https://www.pexels.com/@kampus/" target="_blank" rel="noreferrer">Kampus Production</a>, <a href="https://www.pexels.com/photo/crop-unrecognizable-woman-cutting-bell-pepper-in-kitchen-7262345/" target="_blank" rel="noreferrer">Sarah Chai</a> and <a href="https://www.pexels.com/photo/woman-shopping-in-supermarket-produce-aisle-27175531/" target="_blank" rel="noreferrer">Helena Lopes</a> · <a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">Pexels license</a></div>
 </div>
}
