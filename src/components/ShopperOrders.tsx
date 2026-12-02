import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Bell, Check, CreditCard, MapPin, RefreshCw, ShoppingBag, Truck, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './MarketplaceOrders.css'
import type { Database, Json } from '../lib/database.types'

type Order = Database['public']['Tables']['merchant_orders']['Row']
type OrderItem = Database['public']['Tables']['merchant_order_items']['Row']
type StatusEvent = Database['public']['Tables']['merchant_order_status_events']['Row']
type Delivery = Database['public']['Tables']['delivery_jobs']['Row']
type OrderView = Order & { items: OrderItem[]; events: StatusEvent[]; delivery: Delivery | null }

const money = (value: number, currency: string) => new Intl.NumberFormat('en-TZ',{style:'currency',currency,maximumFractionDigits:0}).format(value)

function selectedOptionNames(snapshot: Json): string[] {
  if (!Array.isArray(snapshot)) return []
  return snapshot.flatMap(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
    return typeof entry.name === 'string' ? [entry.name] : []
  })
}
const timeline = [
  { id:'submitted', label:'Order submitted', description:'Payment has been verified and sent to the merchant.' },
  { id:'accepted', label:'Merchant accepted', description:'The merchant has accepted your order.' },
  { id:'preparing', label:'Preparing your order', description:'Your items are being collected or prepared.' },
  { id:'ready_for_dispatch', label:'Ready for dispatch', description:'The order is packed and ready for collection.' },
  { id:'out_for_delivery', label:'Driver on the way', description:'Your delivery driver has collected your order.' },
  { id:'delivered', label:'Delivered', description:'The merchant or driver marked this order delivered.' },
]

export default function ShopperOrders({ householdId, signedIn, onSignIn }: { householdId: string | undefined; signedIn: boolean; onSignIn: () => void }) {
  const [orders, setOrders] = useState<OrderView[]>([])
  const [loading, setLoading] = useState(true)
  const [busyOrder, setBusyOrder] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [notifications, setNotifications] = useState<Array<{id:string;title:string;body:string;created_at:string;read_at:string|null;notification_type:string}>>([])
  const [notificationBusy, setNotificationBusy] = useState(false)
  const previousStatuses = useRef(new Map<string,string>())

  const loadOrders = useCallback(async (quiet = false) => {
    if (!supabase || !signedIn || !householdId) { previousStatuses.current.clear(); setOrders([]); setNotifications([]); setLoading(false); return }
    if (quiet) setRefreshing(true); else setLoading(true)
    try {
      const [{ data: orderRows, error }, { data: authData }] = await Promise.all([supabase.from('merchant_orders').select('*').eq('household_id',householdId).order('created_at',{ascending:false}).limit(100), supabase.auth.getUser()])
      if (error) throw error
      if (authData.user) {
        const { data: notificationRows, error: notificationError } = await (supabase as any).from('user_notifications').select('id,title,body,created_at,read_at,notification_type').eq('user_id',authData.user.id).order('created_at',{ascending:false}).limit(20)
        if (notificationError) {
          // Notification availability must never block access to order history or delivery tracking.
          setNotifications([])
          setMessage('Your orders loaded, but notifications could not be refreshed.')
        } else {
          setNotifications(notificationRows ?? [])
        }
      }
      const ids = (orderRows ?? []).map(order => order.id)
      if (!ids.length) { previousStatuses.current.clear(); setOrders([]); return }
      const [itemResult,eventResult,deliveryResult] = await Promise.all([
        supabase.from('merchant_order_items').select('*').in('order_id',ids),
        supabase.from('merchant_order_status_events').select('*').in('order_id',ids).order('occurred_at',{ascending:true}),
        supabase.from('delivery_jobs').select('*').in('order_id',ids),
      ])
      if (itemResult.error) throw itemResult.error
      if (eventResult.error) throw eventResult.error
      if (deliveryResult.error) throw deliveryResult.error
      const itemsByOrder = new Map<string,OrderItem[]>()
      const eventsByOrder = new Map<string,StatusEvent[]>()
      const deliveriesByOrder = new Map<string,Delivery>()
      for (const item of itemResult.data ?? []) itemsByOrder.set(item.order_id,[...(itemsByOrder.get(item.order_id) ?? []),item])
      for (const event of eventResult.data ?? []) eventsByOrder.set(event.order_id,[...(eventsByOrder.get(event.order_id) ?? []),event])
      for (const delivery of deliveryResult.data ?? []) deliveriesByOrder.set(delivery.order_id,delivery)
      const mappedOrders=(orderRows ?? []).map(order=>({...order,items:itemsByOrder.get(order.id) ?? [],events:eventsByOrder.get(order.id) ?? [],delivery:deliveriesByOrder.get(order.id) ?? null}))
      if(quiet && previousStatuses.current.size){
        const changedOrder=mappedOrders.find(order=>{
          const previous=previousStatuses.current.get(order.id)
          return Boolean(previous && previous!==order.status)
        })
        if(changedOrder)setMessage('Order update: '+changedOrder.order_code+' is now '+changedOrder.status.replaceAll('_',' ')+'.')
      }
      previousStatuses.current=new Map(mappedOrders.map(order=>[order.id,order.status]))
      setOrders(mappedOrders)
    } catch (error) { setMessage(error instanceof Error?error.message:'Could not load your orders.') }
    finally { setLoading(false); setRefreshing(false) }
  },[householdId,signedIn])

  useEffect(() => { void loadOrders() },[loadOrders])

  const activeDeliveryJobIds = orders
    .filter(order => order.delivery && !['delivered','cancelled','rejected'].includes(order.status))
    .map(order => order.delivery!.id)
    .sort()
  const activeDeliverySubscriptionKey = activeDeliveryJobIds.join(',')

  useEffect(() => {
    if (!supabase || !householdId) return
    let cancelled = false
    let orderChannel: ReturnType<typeof supabase.channel> | null = null
    const deliveryChannels: Array<ReturnType<typeof supabase.channel>> = []

    const subscribe = async () => {
      const { data: authData } = await supabase!.auth.getUser()
      if (cancelled || !authData.user) return

      orderChannel = supabase!.channel('shopper-orders-'+householdId)
        .on('postgres_changes',{event:'*',schema:'public',table:'merchant_orders',filter:'household_id=eq.'+householdId},()=>{void loadOrders(true)})
        .on('postgres_changes',{event:'INSERT',schema:'public',table:'user_notifications',filter:'user_id=eq.'+authData.user.id},()=>{void loadOrders(true)})
        .subscribe()

      for (const deliveryJobId of activeDeliveryJobIds) {
        const channel = supabase!.channel('shopper-delivery-'+deliveryJobId)
          .on('postgres_changes',{event:'*',schema:'public',table:'delivery_jobs',filter:'id=eq.'+deliveryJobId},()=>{void loadOrders(true)})
          .on('postgres_changes',{event:'INSERT',schema:'public',table:'delivery_location_updates',filter:'delivery_job_id=eq.'+deliveryJobId},()=>{void loadOrders(true)})
          .subscribe()
        deliveryChannels.push(channel)
      }
    }

    void subscribe()
    return () => {
      cancelled = true
      if (orderChannel) void supabase?.removeChannel(orderChannel)
      for (const channel of deliveryChannels) void supabase?.removeChannel(channel)
    }
  },[householdId,loadOrders,activeDeliverySubscriptionKey])

  async function markNotificationRead(id: string) {
    if (!supabase) return
    setNotificationBusy(true)
    try {
      const { error } = await (supabase as any).from('user_notifications').update({read_at:new Date().toISOString()}).eq('id',id)
      if (error) throw error
      setNotifications(current=>current.map(item=>item.id===id?{...item,read_at:new Date().toISOString()}:item))
    } catch (error) { setMessage(error instanceof Error?error.message:'Could not update notification.') }
    finally { setNotificationBusy(false) }
  }

  async function confirmReceipt(order: OrderView) {
    if (!supabase) return
    setBusyOrder(order.id);setMessage('')
    try {
      const { error } = await supabase.rpc('confirm_shopper_delivery_received',{p_order_id:order.id})
      if (error) throw error
      setMessage('Receipt confirmed for '+order.order_code+'.')
      await loadOrders(true)
    } catch (error) { setMessage(error instanceof Error?error.message:'Could not confirm receipt.') }
    finally { setBusyOrder(null) }
  }

  if (!signedIn) return <section className="shopper-workspace">
    <div className="workspace-empty order-login-empty"><ShoppingBag size={32}/><b>Sign in to see your orders</b><span>Your order history, payment confirmations and delivery tracking are linked to your household account.</span><button className="workspace-primary-button" onClick={onSignIn}>Sign in or create account <ArrowRight size={15}/></button></div>
  </section>

  return <section className="shopper-workspace">
    <div className="orders-page-heading"><div><span className="workspace-eyebrow">YOUR PURCHASES</span><h1>My orders</h1><p>Follow each merchant order from payment confirmation to delivery.</p></div><button className="workspace-outline-button" disabled={refreshing} onClick={()=>void loadOrders(true)}><RefreshCw size={15}/> Refresh</button></div>
    <section className="orders-notifications"><div className="orders-notifications-head"><div><span className="workspace-eyebrow">UPDATES</span><h2><Bell size={17}/> Notifications</h2></div><span>{notifications.filter(item=>!item.read_at).length} unread</span></div>{notifications.length ? notifications.map(item=><article className={'orders-notification '+(!item.read_at?'unread':'')} key={item.id}><div><b>{item.title}</b><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString('en-TZ',{dateStyle:'medium',timeStyle:'short'})}</small></div>{!item.read_at&&<button disabled={notificationBusy} onClick={()=>void markNotificationRead(item.id)}>Mark read</button>}</article>) : <p className="orders-notifications-empty">Order and delivery updates will appear here.</p>}</section>
    {message && <div className="orders-feedback" role="status">{message}<button onClick={()=>setMessage('')}><X size={14}/></button></div>}
    {loading ? <div className="workspace-empty"><span className="orders-spinner"/><b>Loading your orders…</b></div> :
      orders.length ? <div className="shopper-orders-list">{orders.map(order => {
        const index = timeline.findIndex(step=>step.id===order.status)
        const progress = order.status === 'rejected' || order.status === 'cancelled' || order.status === 'payment_failed' ? -1 : index
        const lastLocation = order.delivery?.location_updated_at ? new Date(order.delivery.location_updated_at) : null
        const hasGps = order.delivery?.current_latitude !== null && order.delivery?.current_latitude !== undefined && order.delivery?.current_longitude !== null && order.delivery?.current_longitude !== undefined
        const isLocationFresh = hasGps && lastLocation !== null && Date.now()-lastLocation.getTime()<120000
        const address = order.delivery_address && typeof order.delivery_address === 'object' && !Array.isArray(order.delivery_address) ? order.delivery_address as Record<string,unknown> : {}
        return <article className="shopper-order-card" key={order.id}>
          <div className="shopper-order-head"><div><span className="workspace-kicker">{new Date(order.created_at).toLocaleString('en-TZ',{dateStyle:'medium',timeStyle:'short'})}</span><h2>{order.order_code}</h2><small>{order.fulfillment_type==='delivery'?'Home delivery':'Store collection'}</small></div><div className="shopper-order-state"><span className={'order-state-dot '+(order.status==='delivered'?'complete':order.status==='rejected'||order.status==='cancelled'?'failed':'active')}/><b>{order.status.replaceAll('_',' ')}</b></div></div>
          <div className="shopper-order-items">{order.items.map(item=>{const options=selectedOptionNames(item.selected_options_snapshot);return <div key={item.id}><span>{item.quantity} × {item.product_name_snapshot}{options.length>0&&<small className="shopper-order-option-names">{options.join(', ')}</small>}</span><b>{money(item.line_total,order.currency_code)}</b></div>})}</div>
          <div className="shopper-order-total"><span>{order.payment_status==='paid'?'Paid total':'Estimated order total'}</span><b>{money(order.total_amount ?? order.subtotal,order.currency_code)}</b></div>
          <div className="shopper-order-payment"><span><CreditCard size={14}/> Payment</span><b>{order.payment_status.replaceAll('_',' ')}{order.payment_provider?' · '+order.payment_provider:''}</b></div>
          {progress>=0 ? <div className="shopper-order-timeline">{timeline.map((step,stepIndex)=><div className={stepIndex<progress?'done':stepIndex===progress?'current':'upcoming'} key={step.id}><span className="timeline-marker">{stepIndex<progress?<Check size={12}/>:stepIndex+1}</span><div><b>{step.label}</b><small>{step.description}</small></div></div>)}</div>
          : <div className="shopper-order-cancelled"><b>{order.status==='awaiting_payment'?'Waiting for payment confirmation':order.status==='payment_failed'?'Payment not completed':order.status==='rejected'?'The merchant declined this order':'This order was cancelled'}</b><span>Check the payment status and any refund information from the payment provider.</span></div>}
          {order.fulfillment_type==='delivery' && <div className="shopper-live-delivery">
            <div><span><Truck size={17}/></span><div><b>{order.delivery?.assigned_driver_name || 'Waiting for a driver'}</b><small>{order.delivery?.assigned_driver_phone || 'The merchant has not assigned a driver yet.'}</small></div><span className="live-indicator">{isLocationFresh?'LIVE':hasGps?'LAST UPDATE':'WAITING'}</span></div>
            {hasGps ? <div className="shopper-live-map">
              <iframe
                title={'Live delivery location for order '+order.order_code}
                loading="lazy"
                referrerPolicy="no-referrer"
                src={'https://www.openstreetmap.org/export/embed.html?bbox='+
                  (order.delivery!.current_longitude! - 0.012)+','+(order.delivery!.current_latitude! - 0.008)+','+
                  (order.delivery!.current_longitude! + 0.012)+','+(order.delivery!.current_latitude! + 0.008)+
                  '&layer=mapnik&marker='+order.delivery!.current_latitude+','+order.delivery!.current_longitude}
              />
              <a href={'https://www.openstreetmap.org/?mlat='+order.delivery!.current_latitude+'&mlon='+order.delivery!.current_longitude+'#map=16/'+order.delivery!.current_latitude+'/'+order.delivery!.current_longitude} target="_blank" rel="noreferrer"><MapPin size={15}/> Open larger map <ArrowRight size={14}/></a>
            </div> : <small className="delivery-no-gps">The live map will appear when the assigned driver starts sharing location.</small>}
            {lastLocation && <small className="delivery-update-time">Last location update: {lastLocation.toLocaleTimeString()}</small>}
            {typeof address.address_line === 'string' && <small className="delivery-address"><MapPin size={13}/>{address.address_line}</small>}
          </div>}
          {order.status==='delivered' && <div className="shopper-receipt-confirmation">{order.shopper_confirmed_at ? <span><Check size={15}/> You confirmed that your order arrived.</span> : <><span>The delivery has been marked complete. Please confirm once you have received your items.</span><button disabled={busyOrder===order.id} onClick={()=>void confirmReceipt(order)}>{busyOrder===order.id?'Saving…':'Confirm receipt'}</button></>}</div>}
          {order.events.length>0 && <details className="shopper-order-history"><summary>Order activity history</summary>{order.events.map(event=><div key={event.id}><span>{event.to_status.replaceAll('_',' ')}</span><small>{new Date(event.occurred_at).toLocaleString()} · {event.actor_type.replaceAll('_',' ')}</small>{event.note&&<p>{event.note}</p>}</div>)}</details>}
        </article>
      })}</div> :
      <div className="workspace-empty order-login-empty"><ShoppingBag size={32}/><b>You have no orders yet</b><span>When you place an order with a connected business, confirmation and delivery updates will appear here.</span></div>
    }
  </section>
}
