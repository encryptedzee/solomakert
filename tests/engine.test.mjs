import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildBasket,changeQuantity,findGaps,getNeeds,parseCatalogue,total} from '../src/engine.ts';
const p=(id,group,price,pack=1,unit='kg',availability='in_stock')=>({id,name:id,group,price,pack,unit,availability});
test('chooses the cheapest complete pack and stays within budget',()=>{
 const products=[p('small','rice',3000),p('large','rice',5000,2),p('beans','beans',2000)];
 const needs=[{group:'rice',amount:2000,label:'Rice'},{group:'beans',amount:1000,label:'Beans'}];
 const r=buildBasket(needs,products,6000);
 assert.deepEqual(r.lines,[{id:'large',qty:1}]);assert.equal(total(r.lines,products),5000);assert.equal(r.gaps[0].group,'beans');
});
test('unavailable and mismatched units are excluded',()=>{const products=[p('bad','rice',1000,1,'l'),p('out','rice',1000,1,'kg','out_of_stock')];const r=buildBasket([{group:'rice',amount:1000,label:'Rice'}],products,10000);assert.equal(r.lines.length,0);assert.equal(r.gaps[0].missing,1000)});
test('partial fulfillment is explicit',()=>{const products=[p('rice','rice',3000)];const r=buildBasket([{group:'rice',amount:3000,label:'Rice'}],products,5000);assert.equal(r.lines[0].qty,1);assert.equal(r.gaps[0].missing,2000)});
test('quantity edits respect budget and removal',()=>{const products=[p('rice','rice',3000)];assert.equal(changeQuantity([], 'rice',2,products,5000),null);const l=changeQuantity([], 'rice',1,products,5000);assert.deepEqual(changeQuantity(l,'rice',-1,products,5000),[]);assert.equal(findGaps([{group:'rice',amount:1000,label:'Rice'}],l,products).length,0)});
test('recipe portions scale, custom starts empty',()=>{assert.equal(getNeeds('meals',4,7,['rice-beans']).find(n=>n.group==='rice').amount,400);assert.deepEqual(getNeeds('custom',4,7,[]),[])});
test('CSV validates quoting, duplicates and units',()=>{const h='sku,name,category,pack_quantity,pack_unit,price_tzs,availability\n';const a=parseCatalogue(h+'a,"Rice, local",rice,1,kg,2000,in_stock','Test');assert.equal(a.products[0].name,'Rice, local');assert.throws(()=>parseCatalogue(h+'a,Rice,rice,1,l,2000,in_stock','Test'));assert.throws(()=>parseCatalogue(h+'a,Rice,rice,1,kg,2000,in_stock\na,Rice,rice,1,kg,2000,in_stock','Test'))});
test('invalid budget cannot generate a basket',()=>{assert.deepEqual(buildBasket([{group:'rice',amount:1000,label:'Rice'}],[p('rice','rice',1)],0).lines,[])});

test('large needs never exceed the per-item quantity limit',()=>{const products=[p('tiny','rice',1,1,'g')];const r=buildBasket([{group:'rice',amount:10000,label:'Rice'}],products,10000);assert.equal(r.lines[0].qty,999);assert.equal(r.gaps[0].missing,9001)});

test('quick intent recognizes local budgets and numeric household details',async()=>{const {parseShoppingIntent}=await import('../src/engine.ts');assert.deepEqual(parseShoppingIntent('TZS 50,000 for 4 people for 7 days'),{goal:'essentials',budget:50000,people:4,days:7});assert.deepEqual(parseShoppingIntent('Plan meals for 2 people with TZS 30k'),{goal:'meals',budget:30000,people:2});assert.deepEqual(parseShoppingIntent('My own shopping list'),{goal:'custom'});assert.deepEqual(parseShoppingIntent('TZS 2 for 999 people for 50 days'),{goal:'essentials'});});