import {useCallback,useEffect,useMemo,useState} from 'react';
import AccountDialog from './components/AccountDialog';
import HouseholdDialog from './components/HouseholdDialog';
import {useShopperAccount} from './lib/useShopperAccount';
import { supabase } from './lib/supabase';
import {readBasketSnapshot,readStoreBasketSnapshot,writeStoreBasketSnapshot} from './lib/basketStorage';
import {ArrowRight,ChevronDown,Heart,Minus,Plus,Search,ShoppingBasket,Utensils,Check,X,Trash2,UserRound,LogOut,CalendarDays,House,MapPin,Flame,Settings,Store,ClipboardList} from 'lucide-react';
import { products as sampleProducts, type Product, type ProductOptionGroup } from './data/catalogue';
const EMPTY_PRODUCTS_BY_STORE:Record<string,typeof sampleProducts>={};
import { useShopperCatalogue } from './data/useShopperCatalogue';
import { useDialogAccessibility } from './hooks/useDialogAccessibility';
import ShopperPages, { type ShopperPage } from './components/ShopperPages';
import ShopperSplash from './components/ShopperSplash';
import MerchantPortal from './components/MerchantPortal';
import type { MealPlanRecord, PlannedMealRecord } from './lib/useShopperAccount';
import type { Json } from './lib/database.types';
const money=(v:number)=>new Intl.NumberFormat('en-TZ',{style:'currency',currency:'TZS',maximumFractionDigits:0}).format(v);
const GUEST_MEAL_PLANS_KEY='solo-basket:guest-meal-plans:v1';
const readGuestMealPlans=():MealPlanRecord[]=>{try{const value=JSON.parse(window.localStorage.getItem(GUEST_MEAL_PLANS_KEY)??'[]') as unknown;return Array.isArray(value)?value as MealPlanRecord[]:[]}catch{return[]}};
const readInitialStoreBaskets=():Record<string,Record<string,number>>=>{
  const current=readStoreBasketSnapshot();
  if(current)return current.baskets;
  const legacy=readBasketSnapshot();
  return legacy?.basket?{'__sample__':legacy.basket}:{};
};
const readInitialBasketOwner=()=>readStoreBasketSnapshot()?.ownerUserId??readBasketSnapshot()?.ownerUserId??null;
export default function App(){
const [query,setQuery]=useState(''),[category,setCategory]=useState('All items'),[basketByStoreId,setBasketByStoreId]=useState<Record<string,Record<string,number>>>(readInitialStoreBaskets),[saved,setSaved]=useState<string[]>([]),[showBasket,setShowBasket]=useState(false),[savedOnly,setSavedOnly]=useState(false),[showPlanPreview,setShowPlanPreview]=useState(false),[showAccountMenu,setShowAccountMenu]=useState(false),[showAllProducts,setShowAllProducts]=useState(false);
const [showAccount,setShowAccount]=useState(false),[showHousehold,setShowHousehold]=useState(false),[selectedProductId,setSelectedProductId]=useState<string|null>(null),[selectedProductStoreId,setSelectedProductStoreId]=useState<string|null>(null),[basketIdsByStore,setBasketIdsByStore]=useState<Record<string,string>>({}),[syncMessage,setSyncMessage]=useState('');
const [selectedOptionsByStoreId,setSelectedOptionsByStoreId]=useState<Record<string,Record<string,string[]>>>({});
const [selectedProductOptionsByGroup,setSelectedProductOptionsByGroup]=useState<Record<string,string[]>>({});
const [activePage,setActivePage]=useState<ShopperPage>('marketplace');
const [activeDepartment,setActiveDepartment]=useState('grocery');
const [showSplash,setShowSplash]=useState(()=>{
  if(window.location.pathname.startsWith('/merchant')||window.location.pathname==='/driver')return false;
  try{return window.sessionStorage.getItem('solo-basket:splash-seen:v1')!=='1'}catch{return true}
});
const finishSplash=useCallback(()=>{
  try{window.sessionStorage.setItem('solo-basket:splash-seen:v1','1')}catch{}
  setShowSplash(false);
},[]);
const [analyticsSessionId]=useState(()=>{try{const key='solo-basket:analytics-session:v1';const existing=window.sessionStorage.getItem(key);if(existing&&/^[0-9a-f-]{36}$/i.test(existing))return existing;const created=crypto.randomUUID();window.sessionStorage.setItem(key,created);return created;}catch{return crypto.randomUUID();}});
const [isMerchantRoute,setIsMerchantRoute]=useState(()=>window.location.pathname.startsWith('/merchant')||window.location.pathname==='/driver');
const [mealPlans,setMealPlans]=useState<MealPlanRecord[]>(()=>readGuestMealPlans());
const [basketReady,setBasketReady]=useState(false),[snapshotOwnerId,setSnapshotOwnerId]=useState<string|null>(readInitialBasketOwner);
const account=useShopperAccount();
const liveCatalogue=useShopperCatalogue();
const productsByStore=liveCatalogue.catalogue?.productsByStore??EMPTY_PRODUCTS_BY_STORE;
const allCatalogueProducts=useMemo(()=>[...sampleProducts,...Object.values(productsByStore).flat()], [productsByStore]);
// Demonstration products are only available before a shopper enters a real merchant.
// Once a merchant is selected, never substitute another store's sample catalogue.
const hasSelectedMerchant=Boolean(liveCatalogue.selectedStoreId);
const catalogueProducts=hasSelectedMerchant
  ? (productsByStore[liveCatalogue.selectedStoreId!]??[])
  : sampleProducts;
const storeProductsById:Record<string,typeof sampleProducts>=hasSelectedMerchant
  ? productsByStore
  : {'__sample__':sampleProducts};
const currentBasketKey=liveCatalogue.selectedStoreId??'__sample__';
const basket=basketByStoreId[currentBasketKey]??{};
const setBasket=(update:Record<string,number>|((previous:Record<string,number>)=>Record<string,number>))=>{
  setBasketByStoreId(previous=>({...previous,[currentBasketKey]:typeof update==='function'?update(previous[currentBasketKey]??{}):update}));
};
const catalogueIsLive=liveCatalogue.catalogue?.source==='retailer';
const signedIn=Boolean(account.session?.user);
useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const returnedCheckoutId=params.get('solo_checkout_id');
  const returnedIntentId=params.get('solo_payment_intent_id');
  if(!returnedCheckoutId||!/^[0-9a-f-]{36}$/i.test(returnedCheckoutId))return;
  if(returnedIntentId&&!/^[0-9a-f-]{36}$/i.test(returnedIntentId))return;
  setActivePage('orders');
  setSyncMessage('You have returned from the payment provider. Solo Basket is checking the provider-verified result; an order is marked paid only after server verification.');
  params.delete('solo_checkout_id');
  params.delete('solo_payment_intent_id');
  params.delete('status');
  params.delete('tx_ref');
  params.delete('transaction_id');
  const remaining=params.toString();
  window.history.replaceState({},'',window.location.pathname+(remaining?'?'+remaining:'')+window.location.hash);
},[]);
useEffect(()=>{
  const syncRoute=()=>setIsMerchantRoute(window.location.pathname.startsWith('/merchant')||window.location.pathname==='/driver');
  window.addEventListener('popstate',syncRoute);
  return()=>window.removeEventListener('popstate',syncRoute);
},[]);
const openMerchantPortal=()=>{window.history.pushState({},'','/merchant');setIsMerchantRoute(true);};

useEffect(()=>{
  if(!signedIn){setMealPlans(readGuestMealPlans());return}
  if(account.accountLoading||!account.household)return;
  let cancelled=false;
  const loadAndMergePlans=async()=>{
    const remote=await account.loadMealPlans();
    const guest=readGuestMealPlans();
    if(guest.length){
      for(const guestPlan of guest){
        if(cancelled)return;
        let destination=remote.find(plan=>plan.title===guestPlan.title&&plan.start_date===guestPlan.start_date&&plan.end_date===guestPlan.end_date);
        if(!destination){
          destination=await account.createMealPlan({title:guestPlan.title,start_date:guestPlan.start_date,end_date:guestPlan.end_date});
          remote.unshift(destination);
        }
        for(const meal of guestPlan.planned_meals){
          await account.savePlannedMeal({
            meal_plan_id:destination.id,
            meal_date:meal.meal_date,
            meal_slot:meal.meal_slot,
            title:meal.title,
            servings:meal.servings,
            ingredients:meal.ingredients,
          });
        }
      }
      if(cancelled)return;
      const refreshed=await account.loadMealPlans();
      window.localStorage.removeItem(GUEST_MEAL_PLANS_KEY);
      setMealPlans(refreshed);
      setSyncMessage('Your guest meal plans have been saved to your household account.');
    }else if(!cancelled){
      setMealPlans(remote);
    }
  };
  loadAndMergePlans().catch(error=>{if(!cancelled)setSyncMessage(error instanceof Error?error.message:'Could not load or merge your meal plans. Your browser copy is preserved.')});
  return()=>{cancelled=true};
},[signedIn,account.accountLoading,account.household?.id]);
useEffect(()=>{if(!signedIn){try{window.localStorage.setItem(GUEST_MEAL_PLANS_KEY,JSON.stringify(mealPlans))}catch{}}},[mealPlans,signedIn]);

const basketDialogRef=useDialogAccessibility<HTMLElement>(showBasket);
const planDialogRef=useDialogAccessibility<HTMLElement>(showPlanPreview);
const productStoreKey=selectedProductStoreId??currentBasketKey;
const selectedProduct=storeProductsById[productStoreKey]?.find(product=>product.id===selectedProductId)??null;
const productDialogRef=useDialogAccessibility<HTMLElement>(Boolean(selectedProduct));
useEffect(()=>{if(!showBasket&&!showAccount&&!showHousehold&&!showPlanPreview&&!selectedProductId)return;const onKeyDown=(event:KeyboardEvent)=>{if(event.key==='Escape'){setShowBasket(false);setShowAccount(false);setShowHousehold(false);setShowPlanPreview(false);setSelectedProductId(null);setSelectedProductStoreId(null);setShowAccountMenu(false);}};window.addEventListener('keydown',onKeyDown);return()=>window.removeEventListener('keydown',onKeyDown);},[showBasket,showAccount,showHousehold,showPlanPreview,selectedProductId]);
const savedStorageKey=signedIn&&account.session?.user?`solo-basket:saved-products:v1:${account.session.user.id}`:'solo-basket:saved-products:v1:guest';
useEffect(()=>{try{const raw=window.localStorage.getItem(savedStorageKey);const parsed:unknown=raw?JSON.parse(raw):[];const local=Array.isArray(parsed)?parsed.flatMap((id):string[]=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0?['demo:'+id]:typeof id==='string'&&/^(demo:[1-9][0-9]*|retailer:[0-9a-f-]{36})$/i.test(id)?[id]:[]):[];setSaved(old=>Array.from(new Set([...old,...local])));}catch{}},[savedStorageKey]);
useEffect(()=>{try{window.localStorage.setItem(savedStorageKey,JSON.stringify(saved));}catch{}},[saved,savedStorageKey]);
useEffect(()=>{if(!signedIn||account.accountLoading||!account.household||!account.session?.user)return;let cancelled=false;account.loadSavedItems().then(remote=>{if(!cancelled)setSaved(old=>Array.from(new Set([...old,...remote])));}).catch(error=>{if(!cancelled)setSyncMessage(error instanceof Error?error.message:'Could not load saved products.');});return()=>{cancelled=true;};},[signedIn,account.accountLoading,account.household?.id,account.session?.user.id]);
useEffect(()=>{
  if(!signedIn||account.accountLoading||!account.household||!account.session?.user)return;
  const guestKey='solo-basket:saved-products:v1:guest';
  let guestIds:string[]=[];
  try{
    const parsed:unknown=JSON.parse(window.localStorage.getItem(guestKey)??'[]');
    guestIds=Array.isArray(parsed)?Array.from(new Set(parsed.filter((id):id is string=>typeof id==='string'&&/^(demo:[1-9][0-9]*|retailer:[0-9a-f-]{36})$/i.test(id)) as string[])):[];
  }catch{return}
  if(!guestIds.length)return;
  let cancelled=false;
  const merged=Array.from(new Set([...saved,...guestIds]));
  setSaved(old=>Array.from(new Set([...old,...guestIds])));
  try{window.localStorage.setItem(`solo-basket:saved-products:v1:${account.session.user.id}`,JSON.stringify(merged))}catch{}
  const retailerIds=Array.from(new Set(guestIds.flatMap(id=>{
    const product=allCatalogueProducts.find(item=>item.id===id);
    return product?.retailerProductId?[product.retailerProductId]:[];
  })));
  Promise.all(retailerIds.map(id=>account.saveItem(id))).then(()=>{
    if(cancelled)return;
    window.localStorage.removeItem(guestKey);
    setSyncMessage('Your guest favourites have been moved into your account.');
  }).catch(error=>{
    if(!cancelled)setSyncMessage(error instanceof Error?error.message:'Some saved products could not be synced yet. They remain on this device.');
  });
  return()=>{cancelled=true};
},[signedIn,account.accountLoading,account.household?.id,account.session?.user.id,allCatalogueProducts]);

useEffect(()=>{if(!signedIn||account.accountLoading||!account.household)return;const retailerIds=saved.flatMap(id=>{const product=catalogueProducts.find(item=>item.id===id);return product?.retailerProductId?[product.retailerProductId]:[];});if(!retailerIds.length)return;let cancelled=false;Promise.all(retailerIds.map(id=>account.saveItem(id))).then(()=>{if(!cancelled)setSyncMessage('Saved products synced to your household.');}).catch(error=>{if(!cancelled)setSyncMessage(error instanceof Error?error.message:'Could not sync saved products.');});return()=>{cancelled=true;};},[saved,signedIn,account.accountLoading,account.household?.id,allCatalogueProducts]);
useEffect(()=>{if(signedIn&&!account.accountLoading&&!account.household)setShowHousehold(true);},[signedIn,account.accountLoading,account.household?.id]);
useEffect(()=>{
  if(account.accountLoading)return;
  if(!signedIn){
    if(snapshotOwnerId!==null){
      setBasketByStoreId({});
      setBasketIdsByStore({});
      setSelectedOptionsByStoreId({});
      setSnapshotOwnerId(null);
      writeStoreBasketSnapshot({ownerUserId:null,baskets:{}});
    }
    setBasketReady(true);
    return;
  }
  if(!account.household||!account.session?.user)return;
  let cancelled=false;
  setBasketReady(false);
  account.loadStoreBaskets(productsByStore).then(async restored=>{
    if(cancelled)return;
    const local=readStoreBasketSnapshot();
    const userId=account.session!.user.id;
    const localBelongsToGuest=local?.ownerUserId===null;
    const localBelongsToThisAccount=local?.ownerUserId===userId;
    const merged:Record<string,Record<string,number>>={...restored.baskets};
    const localCanBeUsed=localBelongsToGuest||localBelongsToThisAccount;
    if(localCanBeUsed&&local){
      for(const [storeId,quantities] of Object.entries(local.baskets)){
        const availableProducts=productsByStore[storeId]??[];
        const valid=Object.fromEntries(Object.entries(quantities).filter(([productId])=>
          availableProducts.some(product=>product.id===productId&&Boolean(product.retailerProductId))
        ));
        if(!Object.keys(valid).length)continue;
        if(localBelongsToThisAccount){
          merged[storeId]=valid;
        }else{
          const target={...(merged[storeId]??{})};
          for(const [productId,quantity] of Object.entries(valid)){
            target[productId]=Math.min(99,(target[productId]??0)+quantity);
          }
          merged[storeId]=target;
        }
      }
    }
    const ids={...restored.basketIds};
    if(localBelongsToGuest){
      for(const [storeId,quantities] of Object.entries(merged)){
        const productList=productsByStore[storeId]??[];
        if(!productList.length||!Object.values(quantities).some(quantity=>quantity>0)||ids[storeId])continue;
        const created=await account.restoreBasket(productList,storeId);
        if(created)ids[storeId]=created.basketId;
      }
    }
    if(cancelled)return;
    setBasketIdsByStore(ids);
    setBasketByStoreId(merged);
    setSelectedOptionsByStoreId(restored.selectedOptionsByStore);
    setSnapshotOwnerId(userId);
    setBasketReady(true);
  }).catch(error=>{
    if(!cancelled){
      setSyncMessage(error instanceof Error?error.message:'Could not restore your store baskets.');
      setBasketReady(true);
    }
  });
  return()=>{cancelled=true};
},[signedIn,account.accountLoading,account.household?.id,account.session?.user.id,productsByStore]);

useEffect(()=>{
  if(basketReady)writeStoreBasketSnapshot({ownerUserId:snapshotOwnerId,baskets:basketByStoreId});
},[basketByStoreId,basketReady,snapshotOwnerId]);

useEffect(()=>{
  if(!signedIn||!basketReady||!account.session?.user)return;
  const userId=account.session.user.id;
  const timer=window.setTimeout(()=>{
    const saveAll=async()=>{
      const nextIds={...basketIdsByStore};
      for(const [storeId,quantities] of Object.entries(basketByStoreId)){
        if(!/^[0-9a-f-]{36}$/i.test(storeId)||!Object.values(quantities).some(quantity=>quantity>0))continue;
        const productList=productsByStore[storeId]??[];
        if(!productList.length)continue;
        let id=nextIds[storeId];
        if(!id){
          const restored=await account.restoreBasket(productList,storeId);
          if(!restored)continue;
          id=restored.basketId;
          nextIds[storeId]=id;
        }
        await account.persistBasket(id,quantities,productList,selectedOptionsByStoreId[storeId]??{});
      }
      setBasketIdsByStore(nextIds);
      setSnapshotOwnerId(userId);
    };
    saveAll().catch(error=>setSyncMessage(error instanceof Error?error.message:'Could not save all store baskets.'));
  },450);
  return()=>window.clearTimeout(timer);
},[basketByStoreId,basketIdsByStore,selectedOptionsByStoreId,basketReady,signedIn,account.session?.user.id,productsByStore]);


useEffect(()=>{
  if(basketReady)writeStoreBasketSnapshot({ownerUserId:snapshotOwnerId,baskets:basketByStoreId});
},[basketByStoreId,basketReady,snapshotOwnerId]);

useEffect(()=>{
  if(!signedIn||!basketReady||!account.session?.user)return;
  const userId=account.session.user.id;
  const timer=window.setTimeout(()=>{
    const saveAll=async()=>{
      const nextIds={...basketIdsByStore};
      for(const [storeId,quantities] of Object.entries(basketByStoreId)){
        if(!/^[0-9a-f-]{36}$/i.test(storeId)||!Object.values(quantities).some(quantity=>quantity>0))continue;
        const productList=productsByStore[storeId]??[];
        if(!productList.length)continue;
        let id=nextIds[storeId];
        if(!id){
          const restored=await account.restoreBasket(productList,storeId);
          if(!restored)continue;
          id=restored.basketId;
          nextIds[storeId]=id;
        }
        await account.persistBasket(id,quantities,productList,selectedOptionsByStoreId[storeId]??{});
      }
      setBasketIdsByStore(nextIds);
      setSnapshotOwnerId(userId);
    };
    saveAll().catch(error=>setSyncMessage(error instanceof Error?error.message:'Could not save all store baskets.'));
  },450);
  return()=>window.clearTimeout(timer);
},[basketByStoreId,basketIdsByStore,basketReady,signedIn,account.session?.user.id,productsByStore]);

const filtered=useMemo(()=>{const list=catalogueProducts.filter(p=>(category==='All items'||p.category===category)&&(!savedOnly||saved.includes(p.id))&&(p.name.toLowerCase().includes(query.toLowerCase())||p.detail.toLowerCase().includes(query.toLowerCase())||p.searchTerms?.some(term=>term.includes(query.toLowerCase().trim()))));return list},[catalogueProducts,category,query,savedOnly,saved]);
const visibleProducts=showAllProducts?filtered:filtered.slice(0,4);
const getSelectedOptions=(product:Product,storeId:string)=>{
  const ids=selectedOptionsByStoreId[storeId]?.[product.id]??[];
  return (product.optionGroups??[]).flatMap(group=>(group.options??[])
    .filter(option=>ids.includes(option.id))
    .map(option=>({groupName:group.name,name:option.name,priceDelta:option.priceDelta,id:option.id})));
};
const getProductUnitPrice=(product:Product,storeId:string)=>{
  return product.price+getSelectedOptions(product,storeId).reduce((sum,option)=>sum+option.priceDelta,0);
};
const selectedProductOptionIds=selectedProduct
  ? (selectedProduct.optionGroups??[]).flatMap(group=>selectedProductOptionsByGroup[group.id]??[])
  : [];
const selectedProductOptions=selectedProduct
  ? (selectedProduct.optionGroups??[]).flatMap(group=>
      group.options
        .filter(option=>(selectedProductOptionsByGroup[group.id]??[]).includes(option.id))
        .map(option=>({id:option.id,groupName:group.name,name:option.name,priceDelta:option.priceDelta}))
    )
  : [];
const selectedProductOptionDelta=selectedProductOptions.reduce((sum,option)=>sum+option.priceDelta,0);
const selectedProductOptionsValid=selectedProduct
  ? (selectedProduct.optionGroups??[]).every(group=>{
      const selectedIds=selectedProductOptionsByGroup[group.id]??[];
      const selectedOptions=group.options.filter(option=>selectedIds.includes(option.id));
      const minimum=Math.max(group.minimumSelected,group.isRequired?1:0);
      return selectedIds.length>=minimum
        && selectedIds.length<=group.maximumSelected
        && selectedOptions.length===selectedIds.length
        && selectedOptions.every(option=>option.isAvailable);
    })
  : true;
const basketItems=catalogueProducts.filter(p=>(basket[p.id]??0)>0);
const activeCount=Object.values(basket).reduce((sum,quantity)=>sum+quantity,0);
const activeSubtotal=basketItems.reduce((sum,product)=>sum+getProductUnitPrice(product,currentBasketKey)*basket[product.id],0);
const allBasketLines=Object.entries(basketByStoreId).flatMap(([storeId,quantities])=>{
  const productList=storeProductsById[storeId]??[];
  const store=liveCatalogue.catalogue?.stores.find(item=>item.id===storeId);
  return productList.filter(product=>(quantities[product.id]??0)>0).map(product=>{
    const selectedOptions=getSelectedOptions(product,storeId);
    return {
      storeId,
      storeName:store?.name??'Sample catalogue',
      retailerName:store?.retailerName??'Solo Basket sample catalogue',
      vertical:store?.vertical??'grocery',
      deliveryEnabled:store?.deliveryEnabled??false,
      pickupEnabled:store?.pickupEnabled??false,
      defaultDeliveryFee:store?.defaultDeliveryFee??null,
      minimumOrderAmount:store?.minimumOrderAmount??null,
      product,
      quantity:quantities[product.id],
      selectedOptionIds:selectedOptions.map(option=>option.id),
      selectedOptions,
      unitPrice:getProductUnitPrice(product,storeId),
    };
  });
});
const count=allBasketLines.reduce((total,line)=>total+line.quantity,0);
const subtotal=allBasketLines.reduce((sum,line)=>sum+line.unitPrice*line.quantity,0);
const quantityAtStore=(storeId:string,id:string,d:number)=>{
  const current=basketByStoreId[storeId]??{};
  const product=storeProductsById[storeId]?.find(item=>item.id===id);
  const currentQuantity=current[id]??0;
  if(d>0&&product?.availability==='out_of_stock'){
    setSyncMessage(product.name+' is currently reported as out of stock by this retailer.')
    return
  }
  if(d>0&&product?.quantityAvailable!==null&&product?.quantityAvailable!==undefined&&currentQuantity+d>product.quantityAvailable){
    setSyncMessage('Only '+product.quantityAvailable+' unit(s) are currently reported available for '+product.name+'.')
    return
  }
  if(d<0&&currentQuantity+d<=0){
    setSelectedOptionsByStoreId(previous=>{
      const currentStore={...(previous[storeId]??{})};
      delete currentStore[id];
      return {...previous,[storeId]:currentStore};
    });
  }
  setBasketByStoreId(previous=>{
    const currentBasket=previous[storeId]??{}
    const next={...currentBasket,[id]:Math.min(99,Math.max(0,(currentBasket[id]??0)+d))}
    if(!next[id])delete next[id]
    return {...previous,[storeId]:next}
  })
  if(d!==0)recordShopperEvent(d>0?'add_to_basket':'remove_from_basket',storeId,id)
};
const recordShopperEvent=(eventName:'product_view'|'add_to_basket'|'remove_from_basket',storeId:string,productId:string)=>{
  const product=storeProductsById[storeId]?.find(item=>item.id===productId);
  if(!signedIn||!account.shopperAnalyticsConsent||!product?.retailerProductId||product.priceSource!=='retailer')return;
  void supabase?.functions.invoke('shopper-analytics',{body:{event_name:eventName,session_id:analyticsSessionId,store_id:storeId,retailer_product_id:product.retailerProductId}}).then(({error})=>{if(error)console.warn('Shopper analytics event was not accepted.',error.message)}).catch(()=>{});
};
const handleProductOpen=(id:string,storeId=currentBasketKey)=>{
  recordShopperEvent('product_view',storeId,id);
  const product=storeProductsById[storeId]?.find(item=>item.id===id);
  const savedOptionIds=selectedOptionsByStoreId[storeId]?.[id]??[];
  const selections=Object.fromEntries((product?.optionGroups??[]).map(group=>[
    group.id,
    group.options.filter(option=>savedOptionIds.includes(option.id)).map(option=>option.id),
  ]));
  setSelectedProductOptionsByGroup(selections);
  setSelectedProductStoreId(storeId);
  setSelectedProductId(id);
};
const toggleProductOption=(group:ProductOptionGroup,optionId:string)=>{
  setSelectedProductOptionsByGroup(previous=>{
    const current=previous[group.id]??[];
    if(group.selectionType==='single')return {...previous,[group.id]:current[0]===optionId?[]:[optionId]};
    const next=current.includes(optionId)?current.filter(id=>id!==optionId):current.length<group.maximumSelected?[...current,optionId]:current;
    return {...previous,[group.id]:next};
  });
};
const qty=(id:string,d:number)=>quantityAtStore(currentBasketKey,id,d);
const handleSelectStore=async(nextStoreId:string)=>{
  if(!nextStoreId||nextStoreId===liveCatalogue.selectedStoreId)return;
  const previousStoreId=liveCatalogue.selectedStoreId;
  if(signedIn&&previousStoreId){
    const quantities=basketByStoreId[previousStoreId]??{};
    const productList=productsByStore[previousStoreId]??[];
    if(productList.length&&Object.values(quantities).some(quantity=>quantity>0)){
      let id=basketIdsByStore[previousStoreId];
      if(!id){
        const restored=await account.restoreBasket(productList,previousStoreId);
        if(restored){id=restored.basketId;setBasketIdsByStore(old=>({...old,[previousStoreId]:id!}));}
      }
      if(id)await account.persistBasket(id,quantities,productList,selectedOptionsByStoreId[previousStoreId]??{});
    }
  }
  liveCatalogue.setSelectedStoreId(nextStoreId);
};

const handleCreateCheckout=async(input:{
  idempotencyKey:string;
  entries:Array<{
    storeId:string;
    fulfillmentType:'delivery'|'pickup';
    address:string;
    phone:string;
    instructions:string;
  }>;
})=>{
  if(!supabase)throw new Error('Checkout is unavailable because the platform database is not configured.');
  if(!signedIn||!account.household)throw new Error('Sign in and set up your household before checkout.');
  if(!input.entries.length)throw new Error('Your basket is empty.');
  const checkoutBaskets:Json[]=[];
  const nextBasketIds={...basketIdsByStore};
  for(const entry of input.entries){
    if(!/^[0-9a-f-]{36}$/i.test(entry.storeId))throw new Error('Demonstration products cannot be checked out. Choose products from a connected merchant.');
    const productList=productsByStore[entry.storeId]??[];
    const quantities=basketByStoreId[entry.storeId]??{};
    const selectedProducts=productList.filter(product=>(quantities[product.id]??0)>0);
    if(!selectedProducts.length)throw new Error('One of the selected store baskets is empty. Review your basket and try again.');
    if(selectedProducts.some(product=>product.priceSource!=='retailer'||!product.retailerProductId))throw new Error('Every item must be a currently published merchant listing before checkout.');
    let basketId=nextBasketIds[entry.storeId];
    if(!basketId){
      const restored=await account.restoreBasket(productList,entry.storeId);
      if(!restored)throw new Error('Could not prepare the saved basket for '+entry.storeId+'.');
      basketId=restored.basketId;
      nextBasketIds[entry.storeId]=basketId;
    }
    await account.persistBasket(basketId,quantities,productList,selectedOptionsByStoreId[entry.storeId]??{});
    const deliveryAddress=entry.fulfillmentType==='delivery'
      ? {address_line:entry.address,phone:entry.phone,instructions:entry.instructions}
      : {};
    checkoutBaskets.push({
      basket_id:basketId,
      fulfillment_type:entry.fulfillmentType,
      delivery_address:deliveryAddress,
      customer_note:entry.instructions||null,
    });
  }
  setBasketIdsByStore(nextBasketIds);
  const {data,error}=await supabase.rpc('place_merchant_checkout',{
    p_baskets:checkoutBaskets,
    p_idempotency_key:input.idempotencyKey,
  });
  if(error)throw error;
  const checkout=Array.isArray(data)?data[0]:null;
  if(!checkout?.checkout_session_id||!checkout.checkout_code)throw new Error('The checkout service did not return a valid checkout confirmation.');
  return {
    checkout_session_id:checkout.checkout_session_id,
    checkout_code:checkout.checkout_code,
    merchant_order_count:Number(checkout.merchant_order_count),
    subtotal:Number(checkout.subtotal),
    delivery_total:Number(checkout.delivery_total),
    total_amount:Number(checkout.total_amount),
  };
};

const handleStartPayment=async(input:{
  checkoutSessionId:string;
  idempotencyKey:string;
  paymentMethod:'mobile_money'|'card';
  phoneNumber:string;
})=>{
  if(!supabase)throw new Error('The payment service is not configured.');
  if(!signedIn||!account.household)throw new Error('Sign in to continue with payment.');
  const {data,error}=await supabase.functions.invoke('payment-initiate',{
    body:{
      checkout_session_id:input.checkoutSessionId,
      idempotency_key:input.idempotencyKey,
      payment_method:input.paymentMethod,
      phone_number:input.phoneNumber,
    },
  });
  if(error){
    let message=error.message;
    const context=(error as {context?:unknown}).context;
    if(context instanceof Response){
      const payload=await context.clone().json().catch(()=>null) as {error?:unknown}|null;
      if(typeof payload?.error==='string')message=payload.error;
    }
    throw new Error(message);
  }
  const paymentUrl=data&&typeof data.payment_url==='string'?data.payment_url:'';
  if(!paymentUrl.startsWith('https://'))throw new Error('The payment service did not return a secure hosted payment URL.');
  return {paymentUrl};
};
const toggleSaved=(id:string,storeId?:string)=>{const removing=saved.includes(id);setSaved(old=>removing?old.filter(x=>x!==id):[...old,id]);const product=(storeId?storeProductsById[storeId]:undefined)?.find(item=>item.id===id)??allCatalogueProducts.find(item=>item.id===id);if(signedIn&&account.household&&product?.retailerProductId){(removing?account.removeSavedItem(product.retailerProductId):account.saveItem(product.retailerProductId)).then(()=>setSyncMessage(removing?'Removed from your saved products.':'Saved to your household account.')).catch(error=>setSyncMessage(error instanceof Error?error.message:'Could not sync this saved product.'));}};
const budgetTarget=Number(account.householdPreferences?.budget_target??0);
const budgetRemaining=budgetTarget-subtotal;
const budgetProgress=budgetTarget>0?Math.min(100,(subtotal/budgetTarget)*100):0;
const budgetState=budgetTarget<=0?'unset':subtotal>budgetTarget?'over':subtotal>=budgetTarget*.85?'close':'within';
const openHousehold=()=>{setShowAccountMenu(false);signedIn?setShowHousehold(true):setShowAccount(true)};
const handleSignOut=async()=>{
  try{
    if(account.session?.user){
      for(const [storeId,id] of Object.entries(basketIdsByStore)){
        const quantities=basketByStoreId[storeId]??{};
        const productList=productsByStore[storeId]??[];
        if(id&&productList.length)await account.persistBasket(id,quantities,productList,selectedOptionsByStoreId[storeId]??{});
      }
    }
    await account.signOut();
    setShowAccountMenu(false);
    setShowHousehold(false);
    setSyncMessage('You have signed out. Your saved basket remains in your account.');
  }catch(error){
    setSyncMessage(error instanceof Error?error.message:'Could not save your baskets before signing out. Please try again.');
  }
};
const handleCreateMealPlan=async(input:{title:string;start_date:string;end_date:string}):Promise<MealPlanRecord>=>{
  if(signedIn){const plan=await account.createMealPlan(input);setMealPlans(old=>[plan,...old]);return plan}
  const plan:MealPlanRecord={id:'guest-plan-'+Date.now(),title:input.title,start_date:input.start_date,end_date:input.end_date,status:'active',planned_meals:[]};
  setMealPlans(old=>[plan,...old]);return plan;
};
const handleSaveMeal=async(input:{meal_plan_id:string;meal_date:string;meal_slot:PlannedMealRecord['meal_slot'];title:string;servings:number;ingredients:{name:string;quantity:number;unit:string}[]}):Promise<void>=>{
  if(input.meal_plan_id.startsWith('guest-plan-')){
    const meal:PlannedMealRecord={id:'guest-meal-'+Date.now(),...input,notes:null};
    setMealPlans(old=>old.map(plan=>plan.id===input.meal_plan_id?{...plan,planned_meals:[...plan.planned_meals.filter(row=>!(row.meal_date===meal.meal_date&&row.meal_slot===meal.meal_slot)),meal]}:plan));
    return;
  }
  await account.savePlannedMeal(input);
  const updated=await account.loadMealPlans();setMealPlans(updated);
};
const handleRemoveMeal=async(mealId:string,planId:string):Promise<void>=>{
  if(planId.startsWith('guest-plan-')){setMealPlans(old=>old.map(plan=>plan.id===planId?{...plan,planned_meals:plan.planned_meals.filter(meal=>meal.id!==mealId)}:plan));return}
  await account.removePlannedMeal(mealId);
  setMealPlans(old=>old.map(plan=>plan.id===planId?{...plan,planned_meals:plan.planned_meals.filter(meal=>meal.id!==mealId)}:plan));
};
const handleSaveProfile=async(input:{display_name:string;preferred_language:'en'|'sw';shopper_analytics_consent:boolean})=>account.saveProfileSettings(input);
const goToPage=(page:ShopperPage)=>{setActivePage(page);setShowAccountMenu(false);window.scrollTo({top:0,behavior:'smooth'});};
const categoryOptions=['All items',...Array.from(new Set(catalogueProducts.map(product=>product.category))).sort((a,b)=>a.localeCompare(b))];

if(isMerchantRoute)return <MerchantPortal onExit={()=>{window.history.pushState({},'','/');setIsMerchantRoute(false);}}/>;
return <div className="app-shell">
{showSplash&&<ShopperSplash isReady={!liveCatalogue.loading&&!account.accountLoading} onFinish={finishSplash}/>}
<div className="sr-only" aria-live="polite" aria-atomic="true">Basket contains {count} items with a subtotal of {money(subtotal)}.</div>
<main className="main-content">
  <header className="topbar sb-global-header">
    <div className="sb-global-header-main">
      <a className="sb-global-brand" href="#" onClick={event=>{event.preventDefault();setSavedOnly(false);setCategory('All items');setQuery('');setShowAllProducts(false);goToPage('marketplace');}}>
        <span className="sb-global-brand-mark"><ShoppingBasket size={22}/></span>
        <span><b>solo basket</b><small>One marketplace. More ways to shop.</small></span>
      </a>
      {activePage==='shop' ? <label className="top-search sb-global-search"><Search size={18}/><input id="product-search" value={query} onChange={event=>{setQuery(event.target.value);setShowAllProducts(true);setSavedOnly(false);}} placeholder="Search products in this store…"/><Search size={18} className="top-search-end"/></label> : activePage==='marketplace' ? <div className="sb-global-discovery-note">Discover independent businesses across every department.</div> : <div className="sb-global-page-context">{activePage==='orders'?'Your orders and delivery updates':activePage==='basket'?'Review items from your selected businesses':activePage==='saved'?'Your saved collections':activePage==='account'?'Your Solo Basket account':'Your account preferences'}</div>}
      <div className="topbar-right sb-global-actions">
        <div className="location-chip"><MapPin size={17}/><span>Dar es Salaam</span><ChevronDown size={14}/></div>

        <button className="sb-global-basket" onClick={()=>goToPage('basket')}><ShoppingBasket size={17}/><span>Basket</span><i>{count}</i></button>
        <button className="merchant-entry-link sb-global-seller" onClick={openMerchantPortal}>Sell on Solo Basket <ArrowRight size={14}/></button>
        {signedIn?<div className="account-menu-wrap"><button className="account-top-button" aria-expanded={showAccountMenu} onClick={()=>setShowAccountMenu(value=>!value)}><span className="account-avatar">{account.session?.user.email?.slice(0,2).toUpperCase()||'SB'}</span><span className="account-name">{account.household?.display_name||'My Account'}</span><ChevronDown size={14}/></button>{showAccountMenu&&<div className="account-menu"><span className="account-menu-email">{account.session?.user.email}</span><button onClick={openHousehold}><House size={15}/> Household settings</button><button className="signout-action" onClick={handleSignOut}><LogOut size={15}/> Sign out</button></div>}</div>:<button className="account-top-button" onClick={()=>setShowAccount(true)}><span className="account-avatar">SB</span><span className="account-name">Sign in</span><ChevronDown size={14}/></button>}
      </div>
    </div>
    <nav className="sb-global-nav" aria-label="Solo Basket navigation">
      <button className={activePage==='marketplace'?'active':''} onClick={()=>goToPage('marketplace')}><Store size={16}/> Discover</button>
      <button className={activePage==='saved'?'active':''} onClick={()=>goToPage('saved')}><Heart size={16}/> Saved items</button>
      <button className={activePage==='orders'?'active':''} onClick={()=>goToPage('orders')}><ClipboardList size={16}/> My orders</button>
      <button className={activePage==='account'?'active':''} onClick={()=>goToPage('account')}><UserRound size={16}/> My account</button>
      <button className={activePage==='settings'?'active':''} onClick={()=>goToPage('settings')}><Settings size={16}/> Settings</button>
      <span className="sb-global-nav-spacer"/>
      <span className="sb-global-nav-caption">Independent stores · One connected experience</span>
    </nav>
  </header>
  <div className="page-wrap">
    {liveCatalogue.loading?<div className="sync-notice" role="status">Checking retailer catalogue…</div>:null}
    {liveCatalogue.error?<div className="sync-notice" role="status">{hasSelectedMerchant?'This merchant catalogue could not be loaded. Live products are hidden until the connection is restored.':'The retailer catalogue could not be loaded. The marketplace is showing clearly labelled demonstration products.'} {liveCatalogue.error}</div>:null}
    {liveCatalogue.catalogue?.message?<div className="sync-notice" role="status">{liveCatalogue.catalogue.message}</div>:null}
    {syncMessage?<div className="sync-notice" role="status">{syncMessage}<button onClick={()=>setSyncMessage('')} aria-label="Dismiss notice"><X size={14}/></button></div>:null}
    {count>0&&(liveCatalogue.catalogue?.stores.length??0)>1?<p className="catalogue-note">Each store keeps its own basket. Your selected stores can be reviewed together before checkout.</p>:null}
    {activePage==='home'?<>
    <div className="approved-dashboard-grid">
      <div className="approved-main-column">
        <section className="hero approved-hero">
          <div className="approved-hero-photo" role="img" aria-label="Fresh produce display inside a supermarket"/>
          <div className="hero-copy"><span className="approved-supermarket-kicker">THE SOLO BASKET SUPERMARKET</span><h1>Your supermarket,<br/>made simpler.</h1><p>Fresh produce, household essentials and everyday favourites — all in one basket.</p><button onClick={()=>document.getElementById('products-section')?.scrollIntoView({behavior:'smooth'})}>Shop supermarket <ArrowRight size={17}/></button></div>
        </section>
        <section className="approved-categories">
          <div className="approved-section-title"><div><h2>Shop by department</h2><p>Find what you need, one aisle at a time.</p></div><button onClick={()=>{setCategory('All items');setSavedOnly(false);setShowAllProducts(true);}}>View all departments <ArrowRight size={14}/></button></div>
          <div className="approved-category-grid">
            {[{name:'Fruits & Vegetables',filter:'Fresh produce',sprite:1},{name:'Dairy & Eggs',filter:'Dairy & eggs',sprite:2},{name:'Pantry Essentials',filter:'Pantry',sprite:3},{name:'Beverages',filter:'Beverages',sprite:4},{name:'Snacks & Treats',filter:'Snacks & treats',sprite:5},{name:'Household',filter:'Household',sprite:6}].map(item=><button key={item.name} className={category===item.filter?'approved-category selected':'approved-category'} onClick={()=>{setCategory(item.filter);setSavedOnly(false);setShowAllProducts(true);}}><span className="approved-category-photo" style={{backgroundPosition:(((item.sprite-1)/5)*100)+'% center'}}/><b>{item.name}</b></button>)}
            <button className="approved-category more-category" onClick={()=>{setCategory('All items');setSavedOnly(false);setShowAllProducts(true);}}><span className="category-more-icon"><b>••</b><b>••</b></span><b>More</b></button>
          </div>
        </section>
        <section className="products-section approved-products" id="products-section">
          <div className="section-head"><div><h2><Flame size={21}/> {savedOnly?'Your Favourites':'Popular Products'}</h2></div><button className="text-action" onClick={()=>setShowAllProducts(value=>!value)}>{showAllProducts?'Show Less':'View All'} <ArrowRight size={15}/></button></div>
          <div className="product-grid">{visibleProducts.map(product=><article className="product-card" key={product.id}>
            <div className="product-image approved-product-photo"><img src={product.image} alt={product.name} loading="lazy" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src='/products/fallback.svg';}}/>{product.badge&&<span className="badge">{product.badge}</span>}<button className={saved.includes(product.id)?'heart saved':'heart'} aria-label={saved.includes(product.id)?'Remove '+product.name+' from favourites':'Save '+product.name} aria-pressed={saved.includes(product.id)} onClick={()=>toggleSaved(product.id)}><Heart size={17} fill={saved.includes(product.id)?'currentColor':'none'}/></button></div>
            <div className="product-info"><h3><button className="product-name" onClick={()=>setSelectedProductId(product.id)}>{product.name}</button></h3><p>{product.detail}</p><div className="buy-row"><b>{money(product.price)}</b>{basket[product.id]?<div className="quantity"><button onClick={()=>qty(product.id,-1)} aria-label={'Decrease '+product.name+' quantity'}><Minus size={13}/></button><b>{basket[product.id]}</b><button onClick={()=>qty(product.id,1)} aria-label={'Increase '+product.name+' quantity'}><Plus size={13}/></button></div>:<button className="add" onClick={()=>qty(product.id,1)}><span>Add to Basket</span><Plus size={14}/></button>}</div></div>
          </article>)}</div>
          {!visibleProducts.length&&<div className="empty"><Search/><b>No products found</b><p>Try another search or category.</p><button onClick={()=>{setQuery('');setCategory('All items');setSavedOnly(false);}}>Clear filters</button></div>}
          {filtered.length>4&&!showAllProducts?<p className="more-products-hint">{filtered.length-4} more products in the catalogue</p>:null}
        </section>
      </div>
      <aside className="approved-side-column">
        <section className="approved-basket-card">
          <div className="approved-side-head"><span className="approved-mini-icon"><ShoppingBasket size={18}/></span><span><b>Your Basket</b><small>{activeCount} {activeCount===1?'item':'items'}</small></span><button onClick={()=>goToPage('basket')} aria-label="Open full basket">View All <ArrowRight size={14}/></button></div>
          {basketItems.length?basketItems.slice(0,3).map(item=><div className="approved-basket-line" key={item.id}><img src={item.image} alt="" loading="lazy"/><div className="approved-basket-product"><b>{item.name}</b><strong>{money(item.price*basket[item.id])}</strong></div><div className="approved-basket-qty"><button onClick={()=>qty(item.id,-1)} aria-label={'Remove one '+item.name}><Minus size={12}/></button><b>{basket[item.id]}</b><button onClick={()=>qty(item.id,1)} aria-label={'Add one '+item.name}><Plus size={12}/></button></div><button className="approved-basket-remove" onClick={()=>qty(item.id,-basket[item.id])} aria-label={'Remove '+item.name+' from basket'}><Trash2 size={15}/></button></div>):<div className="approved-empty-basket"><ShoppingBasket size={24}/><span>Your basket is empty.<br/>Add your favourites to get started.</span></div>}
          <div className="approved-basket-total"><span>Subtotal:</span><b>{money(activeSubtotal)}</b></div>
          <button className="approved-checkout-button" onClick={()=>goToPage('basket')}>Review Basket <ArrowRight size={16}/></button>
        </section>
        <section className="approved-meal-card">
          <div className="approved-side-head"><span><b>Meal Planning</b><small>Plan your meals for the week</small></span><button onClick={()=>setShowPlanPreview(true)} aria-label="Open meal planner"><ArrowRight size={15}/></button></div>
          <div className="approved-meal-photo"><img src="/approved-assets/meal-planner.webp" alt="A prepared meal with rice and vegetables" loading="lazy"/></div>
          <button className="approved-outline-button" onClick={()=>setShowPlanPreview(true)}>Start Planning <ArrowRight size={14}/></button>
        </section>
      </aside>
    </div>
    <section className="approved-advantage-banner">
      <div className="advantage-copy"><h2>The Solo Basket Advantage</h2><p>Shop smarter with our complete grocery solution</p><div className="advantage-points">
        <div><ShoppingBasket size={27}/><span><b>Smart Shopping</b><small>Compare prices & manage budget</small></span></div>
        <div><Flame size={27}/><span><b>Retail Insights</b><small>Understand demand & trends</small></span></div>
        <div><Utensils size={27}/><span><b>Meal Planning</b><small>Turn meals into shopping lists</small></span></div>
      </div></div>
      <img className="advantage-family" src="/approved-assets/family-banner.webp" alt="Family enjoying a meal together" loading="lazy"/>
    </section>
    <footer><span>© 2026 Solo Basket</span><span>{catalogueIsLive?'Retailer catalogue · Published prices · Checkout integration pending':'Sample catalogue · Demonstration prices · No live retailer checkout'}</span><button className="merchant-entry-link" onClick={openMerchantPortal}>Sell on Solo Basket <ArrowRight size={14}/></button></footer>

    </>:<ShopperPages
      page={activePage}
      products={catalogueProducts}
      allProducts={allCatalogueProducts}
      basketByStore={basketByStoreId}
      selectedStoreId={liveCatalogue.selectedStoreId}
      selectedStoreName={liveCatalogue.catalogue?.stores.find(store=>store.id===liveCatalogue.selectedStoreId)?.name??''}
      selectedDepartment={activeDepartment}
      filteredProducts={filtered}
      categories={categoryOptions}
      category={category}
      onCategory={next=>{setCategory(next);setSavedOnly(false);setShowAllProducts(true);}}
      basket={basket}
      saved={saved}
      subtotal={subtotal}
      count={count}
      budgetTarget={budgetTarget}
      budgetState={budgetState}
      household={account.household}
      preferences={account.householdPreferences}
      plans={mealPlans}
      signedIn={signedIn}
      email={account.session?.user.email??''}
      shopperAnalyticsConsent={account.shopperAnalyticsConsent}
      onChangePage={goToPage}
      onSelectStore={(storeId,vertical)=>{setActiveDepartment(vertical??'general');setCategory('All items');setQuery('');setSavedOnly(false);setShowAllProducts(true);void handleSelectStore(storeId);goToPage('shop');}}
      onSell={openMerchantPortal}
      onQuantity={qty}
      basketLines={allBasketLines}
      onQuantityAtStore={quantityAtStore}
      onToggleSaved={toggleSaved}
      onProduct={handleProductOpen}
      onEditHousehold={openHousehold}
      onSignIn={()=>setShowAccount(true)}
      onSignOut={handleSignOut}
      onCreatePlan={handleCreateMealPlan}
      onSaveMeal={handleSaveMeal}
      onRemoveMeal={handleRemoveMeal}
      onSaveProfile={handleSaveProfile}
      onCreateCheckout={handleCreateCheckout}
      onStartPayment={handleStartPayment}
    />}
  </div>
</main>
<aside className="approved-device-preview" aria-hidden="true"><img src="/approved-assets/phone-preview.webp" alt=""/></aside>
{selectedProduct&&<div className="product-detail-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setSelectedProductId(null);setSelectedProductStoreId(null)}}><section ref={productDialogRef} className="product-detail-sheet" role="dialog" aria-modal="true" aria-labelledby="product-detail-title"><button className="account-close" onClick={()=>{setSelectedProductId(null);setSelectedProductStoreId(null)}} aria-label="Close product details"><X size={18}/></button><div className="product-detail-image"><img src={selectedProduct.image} alt={selectedProduct.name} onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src='/products/fallback.svg'}}/></div><div className="product-detail-copy"><span className="eyebrow">{selectedProduct.category} · {selectedProduct.listingType==='prepared_meal'?'Restaurant menu item':selectedProduct.priceSource==='retailer'?'Retailer listing':'Sample listing'}</span><h2 id="product-detail-title">{selectedProduct.name}</h2><p>{selectedProduct.detail}</p><div className="product-detail-price"><b>{money(selectedProduct.price+selectedProductOptionDelta)}</b><span>per {selectedProduct.unit}{selectedProduct.unitPriceLabel ? ' · ' + selectedProduct.unitPriceLabel : ''}{selectedProductOptionDelta!==0?' · includes selected options':''}</span></div><p className="product-detail-note">{selectedProduct.priceSource==='retailer'?'Price and product details supplied by the connected business. Selected option prices are checked again when the basket is saved and at checkout.':'Demonstration product and price. This is not a live retailer listing.'}</p>
{(selectedProduct.optionGroups??[]).filter(group=>group.options.some(option=>option.isAvailable||(selectedProductOptionsByGroup[group.id]??[]).includes(option.id))).map(group=><fieldset className="product-option-group" key={group.id}><legend>{group.name}<small>{group.selectionType==='multiple'?'Choose up to '+group.maximumSelected:'Choose one'}{group.isRequired?' · Required':' · Optional'}</small></legend><div className="product-option-list">{group.options.filter(option=>option.isAvailable||(selectedProductOptionsByGroup[group.id]??[]).includes(option.id)).map(option=>{const active=(selectedProductOptionsByGroup[group.id]??[]).includes(option.id);return <button type="button" key={option.id} disabled={!option.isAvailable&&!active} className={active?'product-option-choice selected':'product-option-choice'} aria-pressed={active} onClick={()=>toggleProductOption(group,option.id)}><span className="product-option-choice-mark">{active?<Check size={13}/>:null}</span><span className="product-option-choice-name">{option.name}{!option.isAvailable&&' · No longer available'}</span><b>{option.priceDelta>0?'+'+money(option.priceDelta):option.priceDelta<0?'−'+money(Math.abs(option.priceDelta)):'Included'}</b></button>})}</div>{(selectedProductOptionsByGroup[group.id]??[]).length<Math.max(group.minimumSelected,group.isRequired?1:0)&&<small className="product-option-required">Choose at least {Math.max(group.minimumSelected,group.isRequired?1:0)} option(s).</small>}</fieldset>)}
{selectedProductOptions.length>0&&<div className="product-option-selected-summary"><b>Your selections</b><span>{selectedProductOptions.map(option=>option.groupName+': '+option.name).join(' · ')}</span></div>}
<button className="product-detail-add" disabled={!selectedProductOptionsValid||selectedProduct.availability==='out_of_stock'} onClick={()=>{const isAlreadyInBasket=Boolean(basketByStoreId[productStoreKey]?.[selectedProduct.id]);setSelectedOptionsByStoreId(previous=>({...previous,[productStoreKey]:{...(previous[productStoreKey]??{}),[selectedProduct.id]:selectedProductOptionIds}}));if(!isAlreadyInBasket)quantityAtStore(productStoreKey,selectedProduct.id,1);setSelectedProductId(null);setSelectedProductStoreId(null)}}>{basketByStoreId[productStoreKey]?.[selectedProduct.id]?'Update options':'Add to basket'} · {money(selectedProduct.price+selectedProductOptionDelta)}</button></div></section></div>}{showBasket&&<div className="backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowBasket(false)}}><aside ref={basketDialogRef} className="drawer" role="dialog" aria-modal="true" aria-labelledby="basket-title"><div className="drawer-head"><div><p className="eyebrow">YOUR SHOPPING LIST</p><h2 id="basket-title">My basket <small>{count} items</small></h2></div><button className="icon-btn" onClick={()=>setShowBasket(false)} aria-label="Close"><X/></button></div>{budgetTarget>0?<section className={`basket-budget ${budgetState}`} aria-label="Basket budget"><div className="basket-budget-top"><span>Basket vs household budget</span><b>{money(subtotal)} <small>of {money(budgetTarget)}</small></b></div><div className="budget-track"><span style={{width:`${budgetProgress}%`}}/></div><div className="basket-budget-bottom"><b>{budgetState==='over'?money(Math.abs(budgetRemaining))+' over budget':budgetState==='close'?'Approaching your budget':money(Math.max(0,budgetRemaining))+' remaining'}</b><span>{budgetState==='over'?'Over budget':budgetState==='close'?'Close to budget':'Within budget'}</span></div>{budgetState==='over'?<div className="budget-adjustment"><b>Bring this basket back within budget</b><p>Try removing one unit of a higher-priced item. Your basket updates immediately, and you can add it back at any time.</p>{[...basketItems].sort((a,b)=>b.price-a.price).slice(0,3).map(item=><button key={item.id} onClick={()=>qty(item.id,-1)}><span>Remove one {item.name}</span><b>− {money(item.price)}</b></button>)}</div>:null}</section>:<button className="set-budget-prompt" onClick={openHousehold}><span><b>Set a household budget</b><small>Track this basket against your grocery target</small></span><ArrowRight size={16}/></button>}<div className="basket-lines">{basketItems.length?basketItems.map(p=><div className="basket-line" key={p.id}><img src={p.image} alt=""/><div className="line-info"><b>{p.name}</b><small>{money(p.price)} / {p.unit}</small><div className="quantity"><button onClick={()=>qty(p.id,-1)}><Minus size={12}/></button><b>{basket[p.id]}</b><button onClick={()=>qty(p.id,1)}><Plus size={12}/></button></div></div><div className="line-end"><b>{money(p.price*basket[p.id])}</b><button aria-label="Remove item" onClick={()=>setBasket(old=>{const n={...old};delete n[p.id];return n})}><Trash2 size={14}/></button></div></div>):<div className="empty-basket"><ShoppingBasket size={30}/><b>Your basket is waiting</b><p>Add a few essentials to get started.</p></div>}</div><div className="drawer-foot"><div><span>Subtotal</span><b>{money(subtotal)}</b></div><p>{basketItems.some(item=>item.priceSource==='sample')?'Contains demonstration prices.':'Retailer prices shown are the latest available published records. Confirm final prices with the retailer.'} Delivery is not included.</p><div className="handoff-note"><b>Retailer checkout is not connected yet.</b><span>This is a planning basket, not a placed order. Your sample prices are for demonstration only.</span></div><button disabled title="Checkout will be enabled after a retailer integration is available">Retailer checkout unavailable</button><button className="continue" onClick={()=>setShowBasket(false)}>Continue shopping</button></div></aside></div>}
<nav className="mobile-nav sb-mobile-nav" aria-label="Shopper navigation">
<button className={activePage==='marketplace'?'active':''} onClick={()=>goToPage('marketplace')}><Store size={19}/><span>Discover</span></button>
<button className={activePage==='basket'?'active':''} onClick={()=>goToPage('basket')}><ShoppingBasket size={19}/><span>Basket{count>0?' · '+count:''}</span></button>
<button className={activePage==='orders'?'active':''} onClick={()=>goToPage('orders')}><ClipboardList size={19}/><span>Orders</span></button>
<button className={activePage==='saved'?'active':''} onClick={()=>goToPage('saved')}><Heart size={19}/><span>Saved</span></button>
<button className={activePage==='account'||activePage==='settings'?'active':''} onClick={()=>goToPage('account')}><UserRound size={19}/><span>Account</span></button>
</nav>
{showPlanPreview&&<div className="account-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setShowPlanPreview(false)}}><section ref={planDialogRef} className="plan-preview" role="dialog" aria-modal="true" aria-labelledby="plan-preview-title"><button className="account-close" onClick={()=>setShowPlanPreview(false)} aria-label="Close planning preview"><X size={18}/></button><span className="account-icon"><CalendarDays size={20}/></span><p className="eyebrow">SOLO BASKET PLANNING</p><h2 id="plan-preview-title">A better week starts with a plan.</h2><p>Plan meals around your household, combine ingredients across recipes, understand pack sizes and turn the finished plan into one organised shopping basket.</p><div className="plan-preview-steps"><div><b>01</b><span>Choose meals for the week</span></div><div><b>02</b><span>Build one consolidated ingredient list</span></div><div><b>03</b><span>Match products and review your budget</span></div></div><div className="plan-preview-footer"><span>Meal-to-basket planning is in development.</span><button onClick={()=>{setShowPlanPreview(false);goToPage('shop');}}>Browse groceries <ArrowRight size={15}/></button></div></section></div>}
{showAccount&&<AccountDialog onClose={()=>setShowAccount(false)} onSignIn={account.signIn} onSignUp={account.signUp}/>}
{showHousehold&&<HouseholdDialog initialHousehold={account.household} initialPreferences={account.householdPreferences} onClose={()=>setShowHousehold(false)} onSave={async input=>{await account.saveHousehold(input);setSyncMessage('Household preferences saved. Preparing your basket…');}}/>}
{account.accountError&&<div className="sync-notice" role="alert">{account.accountError}</div>}
{syncMessage&&<div className="sync-notice" role="status">{syncMessage}</div>}
</div>}
