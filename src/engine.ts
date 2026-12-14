export const groups = ['rice','flour','beans','eggs','milk','tomatoes','onions','greens','fruit','oil','bread','soap','other'] as const;
export type Group = typeof groups[number];
export type Unit = 'g'|'kg'|'ml'|'l'|'each';
export type Product = {id:string;name:string;group:Group;pack:number;unit:Unit;price:number;availability:'in_stock'|'unknown'|'out_of_stock';image?:string};
export type Catalogue = {id:string;name:string;source:'sample'|'imported';products:Product[]};
export type Need = {group:Group;amount:number;label:string};
export type Line = {id:string;qty:number};
export type Gap = {group:Group;label:string;missing:number};
export type Goal = 'essentials'|'meals'|'custom';
export const labels:Record<Group,string> = {rice:'Rice',flour:'Flour',beans:'Beans',eggs:'Eggs',milk:'Milk',tomatoes:'Tomatoes',onions:'Onions',greens:'Leafy greens',fruit:'Fruit',oil:'Cooking oil',bread:'Bread',soap:'Laundry soap',other:'Other'};
export const baseUnits:Record<Group,'g'|'ml'|'each'> = {rice:'g',flour:'g',beans:'g',eggs:'each',milk:'ml',tomatoes:'g',onions:'g',greens:'g',fruit:'g',oil:'ml',bread:'g',soap:'g',other:'each'};
export function baseUnit(unit:Unit){return unit==='kg'?'g':unit==='l'?'ml':unit}
export function packAmount(p:Product){return p.pack*(p.unit==='kg'||p.unit==='l'?1000:1)}
export function money(n:number){return 'TZS '+Math.round(n).toLocaleString('en-GB')}
export function amountText(group:Group,n:number){const unit=baseUnits[group];return unit!=='each'&&n>=1000?Number((n/1000).toFixed(2))+' '+(unit==='g'?'kg':'L'):Math.round(n)+' '+unit}
export function total(lines:Line[], products:Product[]){const index=new Map(products.map(p=>[p.id,p]));return lines.reduce((s,l)=>s+(index.get(l.id)?.price??0)*l.qty,0)}
export function validBudget(n:number){return Number.isSafeInteger(n)&&n>=1000&&n<=10000000}
export const recipes = [
 {id:'rice-beans',name:'Rice & beans',note:'Rice, beans, tomatoes and greens',needs:{rice:100,beans:70,tomatoes:60,onions:25,greens:75,oil:10}},
 {id:'ugali-greens',name:'Ugali & greens',note:'Maize flour, greens and tomatoes',needs:{flour:120,greens:125,tomatoes:60,onions:25,oil:10}},
 {id:'eggs-toast',name:'Eggs & toast',note:'Eggs, bread and tomatoes',needs:{eggs:2,bread:100,tomatoes:40,oil:5}},
] as const;
export function getNeeds(goal:Goal,people:number,days:number,chosen:string[]):Need[]{
 const count=Math.max(1,Math.min(12,Math.floor(people))), duration=Math.max(1,Math.min(30,Math.floor(days)));
 const acc=new Map<Group,number>();
 const add=(g:Group,n:number)=>acc.set(g,(acc.get(g)??0)+n);
 if(goal==='essentials'){
  const scale=count*duration;
  const template:[Group,number][]=[['rice',95],['flour',80],['beans',45],['oil',15],['tomatoes',70],['onions',30],['greens',70],['eggs',0.6],['fruit',100],['milk',100],['bread',45]];
  template.forEach(([g,n])=>add(g,Math.ceil(n*scale)));
 }else if(goal==='meals'){
  for(const recipe of recipes.filter(r=>chosen.includes(r.id)))for(const [g,n] of Object.entries(recipe.needs))add(g as Group,n*count);
 }
 return [...acc].map(([group,amount])=>({group,amount,label:labels[group]}));
}
export function buildBasket(needs:Need[],products:Product[],budget:number):{lines:Line[];gaps:Gap[]}{
 if(!validBudget(budget))return {lines:[],gaps:needs.map(n=>({group:n.group,label:n.label,missing:n.amount}))};
 const lines:Line[]=[];let left=budget;
 for(const n of needs){
  if(!Number.isFinite(n.amount)||n.amount<=0)continue;
  const candidates=products.filter(p=>p.group===n.group&&baseUnit(p.unit)===baseUnits[n.group]&&p.availability!=='out_of_stock'&&Number.isSafeInteger(p.price)&&p.price>0&&packAmount(p)>0);
  const ranked=candidates.map(p=>{
   const full=Math.ceil(n.amount/packAmount(p));
   const qty=Math.min(999,full,Math.floor(left/p.price));
   return {p,qty,coverage:Math.min(n.amount,qty*packAmount(p)),cost:qty*p.price};
  }).filter(x=>x.qty>0).sort((a,b)=>b.coverage-a.coverage||a.cost-b.cost||(a.p.availability==='in_stock'?0:1)-(b.p.availability==='in_stock'?0:1)||a.p.id.localeCompare(b.p.id));
  const best=ranked[0];
  if(best){lines.push({id:best.p.id,qty:best.qty});left-=best.cost}
 }
 return {lines,gaps:findGaps(needs,lines,products)};
}
export function findGaps(needs:Need[],lines:Line[],products:Product[]):Gap[]{
 const index=new Map(products.map(p=>[p.id,p]));
 const amounts=new Map<Group,number>();
 for(const l of lines){const p=index.get(l.id);if(p&&baseUnit(p.unit)===baseUnits[p.group])amounts.set(p.group,(amounts.get(p.group)??0)+l.qty*packAmount(p))}
 return needs.flatMap(n=>{const missing=Math.max(0,n.amount-(amounts.get(n.group)??0));return missing>0.00001?[{group:n.group,label:n.label,missing}]:[]});
}
export function changeQuantity(lines:Line[],id:string,delta:number,products:Product[],budget:number):Line[]|null{
 const p=products.find(x=>x.id===id);
 if(!p||!Number.isInteger(delta)||!validBudget(budget)||(delta>0&&p.availability==='out_of_stock'))return null;
 const qty=Math.max(0,(lines.find(l=>l.id===id)?.qty??0)+delta);
 if(qty>999)return null;
 const next=lines.some(l=>l.id===id)?lines.flatMap(l=>l.id===id?(qty?[{id,qty}]:[]):[l]):qty?[...lines,{id,qty}]:lines;
 if(delta>0&&total(next,products)>budget)return null;
 return next;
}
// RFC-style quoted fields, CRLF and escaped quotes; never evaluate CSV values.
function csvRows(input:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],field='',quoted=false;
 const s=input.replace(/^\uFEFF/,'');
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else quoted=false}else field+=c;continue}
  if(c==='"'&&field===''){quoted=true;continue}
  if(c===','){row.push(field.trim());field='';continue}
  if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean))rows.push(row);row=[];field='';continue}
  field+=c;
 }
 if(quoted)throw new Error('The CSV contains an unclosed quote.');
 row.push(field.trim());if(row.some(Boolean))rows.push(row);
 return rows;
}
export function parseCatalogue(input:string,name:string):Catalogue{
 if(input.length>1500000)throw new Error('Catalogue is too large (maximum 1.5 MB).');
 const rows=csvRows(input);
 const headers=['sku','name','category','pack_quantity','pack_unit','price_tzs','availability'];
 if(!rows.length||rows[0].join(',')!==headers.join(','))throw new Error('Use the supplied CSV template and keep its column headers.');
 if(rows.length<2||rows.length>5001)throw new Error('Provide between 1 and 5,000 products.');
 const seen=new Set<string>();
 const products:Product[]=rows.slice(1).map((r,i)=>{
  const [id,productName,group,packText,unit,priceText,availability]=r;
  const pack=Number(packText),price=Number(priceText);
  if(r.length!==7||!id||id.length>80||seen.has(id)||!productName||productName.length>160||!groups.includes(group as Group)||!['g','kg','ml','l','each'].includes(unit)||!Number.isFinite(pack)||pack<=0||pack>100000||pack*(unit==='kg'||unit==='l'?1000:1)<1||!Number.isSafeInteger(price)||price<1||price>10000000||!['in_stock','unknown','out_of_stock'].includes(availability))throw new Error('Invalid or duplicate product at row '+(i+2)+'. Check the template and category/unit values.');
  if(group!=='other'&&baseUnit(unit as Unit)!==baseUnits[group as Group])throw new Error('Incompatible package unit at row '+(i+2)+'.');
  seen.add(id);return {id,name:productName,group:group as Group,pack,unit:unit as Unit,price,availability:availability as Product['availability']};
 });
 const clean=name.trim().slice(0,80);
 if(!clean)throw new Error('Enter a catalogue name.');
 return {id:'imported:'+clean,name:clean,source:'imported',products};
}
export const csvTemplate='sku,name,category,pack_quantity,pack_unit,price_tzs,availability\nR001,Example rice,rice,1,kg,4000,in_stock\nB001,Example beans,beans,500,g,2500,unknown\n';

export type ShoppingIntent = {goal:Goal;budget?:number;people?:number;days?:number};
export function parseShoppingIntent(text:string):ShoppingIntent {
 const s=text.trim().toLowerCase();
 const goal:Goal=/\b(meals?|cook|cooking|recipe|recipes|pika|mapishi)\b/.test(s)?'meals':/\b(custom|my own|shopping list|orodha)\b/.test(s)?'custom':'essentials';
 const out:ShoppingIntent={goal};
 const cash=s.match(/(?:\btzs\b|\btshs?\b|\bshilingi\b)\s*([\d,]+(?:\.\d+)?)\s*(k\b)?/)??s.match(/\b([\d,]+(?:\.\d+)?)\s*(k\b)?\s*(?:tzs|tshs?|shilingi)\b/);
 if(cash){const n=Number(cash[1].replace(/,/g,''))*(cash[2]?1000:1);if(validBudget(n))out.budget=n}
 const people=s.match(/\b(\d{1,2})\s*(?:people|persons?|adults?|watu)\b/);
 const days=s.match(/\b(\d{1,2})\s*(?:days?|siku)\b/)??s.match(/\bsiku\s+(\d{1,2})\b/);
 if(people&&Number(people[1])>=1&&Number(people[1])<=12)out.people=Number(people[1]);
 if(days&&Number(days[1])>=1&&Number(days[1])<=30)out.days=Number(days[1]);
 return out;
}
