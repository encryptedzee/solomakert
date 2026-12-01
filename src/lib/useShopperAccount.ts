import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type ShopperProduct = {
  id: string
  name: string
  price: number
  unit: string
  productId?: string
  retailerProductId?: string
}

export type HouseholdProfile = {
  id: string
  display_name: string
  household_size: number | null
  city: string | null
  region: string | null
}

export type HouseholdPreferences = {
  budget_target: number | null
  dietary_preferences: string[]
}

export function useShopperAccount() {
  const [session, setSession] = useState<Session | null>(null)
  const [household, setHousehold] = useState<HouseholdProfile | null>(null)
  const [householdPreferences, setHouseholdPreferences] = useState<HouseholdPreferences | null>(null)
  const [accountLoading, setAccountLoading] = useState(Boolean(supabase))
  const [accountError, setAccountError] = useState<string | null>(null)

  const loadHousehold = useCallback(async (userId: string) => {
    if (!supabase) return null
    const { data, error } = await supabase
      .from('households')
      .select('id, display_name, household_size, city, region')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error

    setHousehold(data)
    if (!data) {
      setHouseholdPreferences(null)
      return null
    }

    const { data: preferences, error: preferencesError } = await supabase
      .from('household_preferences')
      .select('budget_target, dietary_preferences')
      .eq('household_id', data.id)
      .maybeSingle()
    if (preferencesError) throw preferencesError
    setHouseholdPreferences(preferences ?? null)
    return data
  }, [])

  useEffect(() => {
    if (!supabase) {
      setAccountLoading(false)
      return
    }
    let alive = true
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!alive) return
      if (error) setAccountError(error.message)
      setSession(data.session)
      if (data.session?.user) {
        try {
          await loadHousehold(data.session.user.id)
        } catch (e) {
          if (alive) setAccountError(e instanceof Error ? e.message : 'Could not load your household.')
        }
      }
      if (alive) setAccountLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setHousehold(null)
      setHouseholdPreferences(null)
      setAccountLoading(Boolean(nextSession?.user))
      if (nextSession?.user) {
        // Defer database work outside the auth callback to avoid locking auth state.
        window.setTimeout(() => {
          if (!alive) return
          loadHousehold(nextSession.user.id)
            .catch(e => { if (alive) setAccountError(e instanceof Error ? e.message : 'Could not load your household.') })
            .finally(() => { if (alive) setAccountLoading(false) })
        }, 0)
      } else {
        setAccountLoading(false)
      }
    })
    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [loadHousehold])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Connect the Supabase environment variables before signing in.')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    if (!supabase) throw new Error('Connect the Supabase environment variables before creating an account.')
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  const saveHousehold = useCallback(async (input: {
    display_name: string
    household_size: number
    city: string
    region: string
    budget_target: number | null
    dietary_preferences: string[]
  }) => {
    if (!supabase || !session?.user) throw new Error('Sign in to save your household.')
    const householdValues = {
      user_id: session.user.id,
      display_name: input.display_name,
      household_size: input.household_size,
      city: input.city.trim() || null,
      region: input.region.trim() || null,
      currency_code: 'TZS',
    }
    const householdQuery = household
      ? supabase.from('households').update(householdValues).eq('id', household.id)
      : supabase.from('households').insert(householdValues)
    const { data, error } = await householdQuery
      .select('id, display_name, household_size, city, region')
      .single()
    if (error) throw error

    const { data: preferences, error: preferenceError } = await supabase
      .from('household_preferences')
      .upsert({
        household_id: data.id,
        budget_target: input.budget_target,
        dietary_preferences: input.dietary_preferences,
      }, { onConflict: 'household_id' })
      .select('budget_target, dietary_preferences')
      .single()
    if (preferenceError) throw preferenceError

    setHousehold(data)
    setHouseholdPreferences(preferences)
    return data
  }, [session, household])

  const restoreBasket = useCallback(async (products: ShopperProduct[], storeId?: string | null) => {
    if (!supabase || !session?.user || !household) return null
    const { data: baskets, error: basketError } = await supabase
      .from('baskets')
      .select('id')
      .eq('household_id', household.id)
      .eq('status', 'draft')
      .order('updated_at', { ascending: false })
      .limit(1)
    const scopedBaskets = storeId
      ? await supabase.from('baskets').select('id').eq('household_id', household.id).eq('status', 'draft').eq('store_id', storeId).order('updated_at', { ascending: false }).limit(1)
      : await supabase.from('baskets').select('id').eq('household_id', household.id).eq('status', 'draft').is('store_id', null).order('updated_at', { ascending: false }).limit(1)
    if (basketError) throw basketError
    if (scopedBaskets.error) throw scopedBaskets.error

    let basketId = scopedBaskets.data?.[0]?.id ?? baskets?.[0]?.id
    if (!basketId) {
      const { data, error } = await supabase.from('baskets').insert({
        household_id: household.id,
        title: 'My basket',
        currency_code: 'TZS',
        store_id: storeId ?? null,
      }).select('id').single()
      if (error) throw error
      basketId = data.id
    }

    const { data: rows, error } = await supabase
      .from('basket_items')
      .select('client_product_key, product_id, retailer_product_id, product_name_snapshot, quantity')
      .eq('basket_id', basketId)
    if (error) throw error

    const restored: Record<string, number> = {}
    for (const row of rows ?? []) {
      const product = products.find(item =>
        (row.client_product_key && item.id === row.client_product_key)
        || (row.retailer_product_id && item.retailerProductId === row.retailer_product_id)
        || (row.product_id && item.productId === row.product_id)
        || (!row.client_product_key && !row.product_id && !row.retailer_product_id
          && item.name === row.product_name_snapshot)
      )
      if (product) restored[product.id] = Math.min(99, (restored[product.id] ?? 0) + Number(row.quantity))
    }
    return { basketId, basket: restored }
  }, [household, session])

  const persistBasket = useCallback(async (
    basketId: string,
    basket: Record<string, number>,
    products: ShopperProduct[],
  ) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const items = products
      .filter(product => (basket[product.id] ?? 0) > 0)
      .map(product => ({
        client_product_key: product.id,
        product_id: product.productId ?? null,
        retailer_product_id: product.retailerProductId ?? null,
        product_name_snapshot: product.name,
        quantity: basket[product.id],
        unit: product.unit,
        unit_price_snapshot: product.price,
      }))
    const { error } = await supabase.rpc('sync_basket_items', {
      p_basket_id: basketId,
      p_items: items,
    })
    if (error) throw error
  }, [])

  return {
    session, household, householdPreferences, accountLoading, accountError, setAccountError,
    signIn, signUp, signOut, saveHousehold, restoreBasket, persistBasket,
  }
}
