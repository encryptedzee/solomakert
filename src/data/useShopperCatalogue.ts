import { useEffect, useState } from 'react'
import { loadShopperCatalogue, type ShopperCatalogueResult } from './shopperCatalogue'
import { supabase } from '../lib/supabase'

export function useShopperCatalogue() {
  const [catalogue, setCatalogue] = useState<ShopperCatalogueResult | null>(null)
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    loadShopperCatalogue(selectedStoreId)
      .then(result => {
        if (!active) return
        setCatalogue(result)
        if (result?.stores.length && !result.stores.some(store => store.id === selectedStoreId)) {
          setSelectedStoreId(result.stores[0].id)
        }
      })
      .catch(reason => {
        if (!active) return
        setError(reason instanceof Error ? reason.message : 'Could not load the retailer catalogue.')
        setCatalogue(null)
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [selectedStoreId])

  useEffect(() => {
    const client = supabase
    if (!client || !selectedStoreId) return
    const channel = client.channel('shopper-inventory-' + selectedStoreId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'inventory_snapshots',
        filter: 'store_id=eq.' + selectedStoreId,
      }, () => {
        loadShopperCatalogue(selectedStoreId)
          .then(result => setCatalogue(result))
          .catch(reason => setError(reason instanceof Error ? reason.message : 'Could not refresh stock availability.'))
      })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [selectedStoreId])

  return { catalogue, selectedStoreId, setSelectedStoreId, loading, error }
}
