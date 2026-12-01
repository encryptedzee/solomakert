import { useEffect, useState } from 'react'
import { loadShopperCatalogue, type ShopperCatalogueResult } from './shopperCatalogue'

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

  return { catalogue, selectedStoreId, setSelectedStoreId, loading, error }
}
