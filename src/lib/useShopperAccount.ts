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

export type MealIngredient = {
  name: string
  quantity: number
  unit: string
  product_id?: string
  is_optional?: boolean
}

export type PlannedMealRecord = {
  id: string
  meal_plan_id: string
  meal_date: string
  meal_slot: 'breakfast' | 'lunch' | 'dinner' | 'snack'
  title: string
  servings: number
  ingredients: MealIngredient[]
  notes: string | null
}

export type MealPlanRecord = {
  id: string
  title: string
  start_date: string
  end_date: string
  status: 'draft' | 'active' | 'archived'
  planned_meals: PlannedMealRecord[]
}

export function useShopperAccount() {
  const [session, setSession] = useState<Session | null>(null)
  const [household, setHousehold] = useState<HouseholdProfile | null>(null)
  const [householdPreferences, setHouseholdPreferences] = useState<HouseholdPreferences | null>(null)
  const [accountLoading, setAccountLoading] = useState(Boolean(supabase))
  const [accountError, setAccountError] = useState<string | null>(null)
  const [shopperAnalyticsConsent, setShopperAnalyticsConsent] = useState(false)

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
    if (!session?.user) {
      setShopperAnalyticsConsent(false)
      return
    }
    let cancelled = false
    supabase?.from('profiles')
      .select('shopper_analytics_consent')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setAccountError('Could not load your analytics privacy preference.')
          return
        }
        setShopperAnalyticsConsent(data?.shopper_analytics_consent === true)
      })
    return () => { cancelled = true }
  }, [session?.user.id])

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

  const loadSavedItems = useCallback(async () => {
    if (!supabase || !session?.user || !household) return []
    const { data, error } = await supabase
      .from('saved_items')
      .select('retailer_product_id')
      .eq('household_id', household.id)
      .not('retailer_product_id', 'is', null)
    if (error) throw error
    return (data ?? [])
      .flatMap(row => row.retailer_product_id ? [`retailer:${row.retailer_product_id}`] : [])
  }, [household, session])

  const saveItem = useCallback(async (retailerProductId: string) => {
    if (!supabase || !session?.user || !household) throw new Error('Sign in and set up a household to sync saved products.')
    const { error } = await supabase.from('saved_items').insert({
      household_id: household.id,
      retailer_product_id: retailerProductId,
    })
    // A retry after a network interruption can hit the household/product unique index.
    if (error && error.code !== '23505') throw error
  }, [household, session])

  const removeSavedItem = useCallback(async (retailerProductId: string) => {
    if (!supabase || !session?.user || !household) throw new Error('Sign in and set up a household to manage saved products.')
    const { error } = await supabase
      .from('saved_items')
      .delete()
      .eq('household_id', household.id)
      .eq('retailer_product_id', retailerProductId)
    if (error) throw error
  }, [household, session])

  const restoreBasket = useCallback(async (products: ShopperProduct[], storeId?: string | null) => {
    if (!supabase || !session?.user || !household) return null
    const scopedBaskets = storeId
      ? await supabase.from('baskets').select('id').eq('household_id', household.id).eq('status', 'draft').eq('store_id', storeId).order('updated_at', { ascending: false }).limit(1)
      : await supabase.from('baskets').select('id').eq('household_id', household.id).eq('status', 'draft').is('store_id', null).order('updated_at', { ascending: false }).limit(1)
    if (scopedBaskets.error) throw scopedBaskets.error

    let basketId = scopedBaskets.data?.[0]?.id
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
      .select('client_product_key, product_id, retailer_product_id, product_name_snapshot, quantity, selected_option_ids')
      .eq('basket_id', basketId)
    if (error) throw error

    const restored: Record<string, number> = {}
    const restoredOptions: Record<string, string[]> = {}
    for (const row of rows ?? []) {
      const product = products.find(item =>
        (row.client_product_key && item.id === row.client_product_key)
        || (row.retailer_product_id && item.retailerProductId === row.retailer_product_id)
        || (row.product_id && item.productId === row.product_id)
        || (!row.client_product_key && !row.product_id && !row.retailer_product_id
          && item.name === row.product_name_snapshot)
      )
      if (product) {
        restored[product.id] = Math.min(99, (restored[product.id] ?? 0) + Number(row.quantity))
        const optionIds = row.selected_option_ids ?? []
        if (optionIds.length) restoredOptions[product.id] = optionIds
      }
    }
    return { basketId, basket: restored, selectedOptions: restoredOptions }
  }, [household, session])

  const loadStoreBaskets = useCallback(async (productsByStore: Record<string, ShopperProduct[]>) => {
    if (!supabase || !session?.user || !household) {
      return { basketIds: {} as Record<string, string>, baskets: {} as Record<string, Record<string, number>>, selectedOptionsByStore: {} as Record<string, Record<string, string[]>> }
    }
    const storeIds = Object.keys(productsByStore).filter(id => /^[0-9a-f-]{36}$/i.test(id))
    if (!storeIds.length) {
      return { basketIds: {} as Record<string, string>, baskets: {} as Record<string, Record<string, number>>, selectedOptionsByStore: {} as Record<string, Record<string, string[]>> }
    }

    const { data: basketRows, error: basketError } = await supabase
      .from('baskets')
      .select('id, store_id, updated_at')
      .eq('household_id', household.id)
      .eq('status', 'draft')
      .in('store_id', storeIds)
      .order('updated_at', { ascending: false })
    if (basketError) throw basketError

    const latestByStore = new Map<string, { id: string; store_id: string }>()
    for (const row of basketRows ?? []) {
      if (row.store_id && !latestByStore.has(row.store_id)) {
        latestByStore.set(row.store_id, { id: row.id, store_id: row.store_id })
      }
    }
    const chosen = Array.from(latestByStore.values())
    const basketIds = Object.fromEntries(chosen.map(row => [row.store_id, row.id]))
    if (!chosen.length) return { basketIds, baskets: {} as Record<string, Record<string, number>>, selectedOptionsByStore: {} as Record<string, Record<string, string[]>> }

    const { data: itemRows, error: itemError } = await supabase
      .from('basket_items')
      .select('basket_id, client_product_key, product_id, retailer_product_id, product_name_snapshot, quantity, selected_option_ids')
      .in('basket_id', chosen.map(row => row.id))
    if (itemError) throw itemError

    const storeByBasketId = new Map(chosen.map(row => [row.id, row.store_id]))
    const baskets: Record<string, Record<string, number>> = {}
    const selectedOptionsByStore: Record<string, Record<string, string[]>> = {}
    for (const row of itemRows ?? []) {
      const storeId = storeByBasketId.get(row.basket_id)
      if (!storeId) continue
      const products = productsByStore[storeId] ?? []
      const product = products.find(item =>
        (row.client_product_key && item.id === row.client_product_key)
        || (row.retailer_product_id && item.retailerProductId === row.retailer_product_id)
        || (row.product_id && item.productId === row.product_id)
        || (!row.client_product_key && !row.product_id && !row.retailer_product_id
          && item.name === row.product_name_snapshot)
      )
      if (product) {
        const current = baskets[storeId] ?? {}
        current[product.id] = Math.min(99, (current[product.id] ?? 0) + Number(row.quantity))
        baskets[storeId] = current
        const optionIds = row.selected_option_ids ?? []
        if (optionIds.length) {
          selectedOptionsByStore[storeId] = selectedOptionsByStore[storeId] ?? {}
          selectedOptionsByStore[storeId][product.id] = optionIds
        }
      }
    }
    return { basketIds, baskets, selectedOptionsByStore }
  }, [household, session])

  const persistBasket = useCallback(async (
    basketId: string,
    basket: Record<string, number>,
    products: ShopperProduct[],
    selectedOptionIdsByProduct: Record<string, string[]> = {},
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
        selected_option_ids: selectedOptionIdsByProduct[product.id] ?? [],
      }))
    const { error } = await supabase.rpc('sync_basket_items', {
      p_basket_id: basketId,
      p_items: items,
    })
    if (error) throw error
  }, [])


  const loadMealPlans = useCallback(async (): Promise<MealPlanRecord[]> => {
    if (!supabase || !session?.user || !household) return []
    const { data, error } = await supabase
      .from('meal_plans')
      .select('id, title, start_date, end_date, status, planned_meals(id, meal_plan_id, meal_date, meal_slot, title, servings, ingredients, notes)')
      .eq('household_id', household.id)
      .neq('status', 'archived')
      .order('start_date', { ascending: false })
      .limit(12)
    if (error) throw error
    return (data ?? []).map(plan => ({
      id: plan.id,
      title: plan.title,
      start_date: plan.start_date,
      end_date: plan.end_date,
      status: plan.status as MealPlanRecord['status'],
      planned_meals: (plan.planned_meals ?? []).map(meal => ({
        id: meal.id,
        meal_plan_id: meal.meal_plan_id,
        meal_date: meal.meal_date,
        meal_slot: meal.meal_slot as PlannedMealRecord['meal_slot'],
        title: meal.title,
        servings: meal.servings,
        ingredients: Array.isArray(meal.ingredients) ? meal.ingredients as unknown as MealIngredient[] : [],
        notes: meal.notes,
      })),
    }))
  }, [session, household])

  const createMealPlan = useCallback(async (input: {
    title: string
    start_date: string
    end_date: string
  }): Promise<MealPlanRecord> => {
    if (!supabase || !session?.user || !household) throw new Error('Sign in and set up your household before saving a meal plan.')
    const { data, error } = await supabase
      .from('meal_plans')
      .insert({
        household_id: household.id,
        title: input.title.trim() || 'My weekly meal plan',
        start_date: input.start_date,
        end_date: input.end_date,
        status: 'active',
      })
      .select('id, title, start_date, end_date, status')
      .single()
    if (error) throw error
    return { ...data, status: data.status as MealPlanRecord['status'], planned_meals: [] }
  }, [session, household])

  const savePlannedMeal = useCallback(async (input: {
    meal_plan_id: string
    meal_date: string
    meal_slot: PlannedMealRecord['meal_slot']
    title: string
    servings: number
    ingredients: MealIngredient[]
  }): Promise<void> => {
    if (!supabase || !session?.user || !household) throw new Error('Sign in and set up your household before saving meals.')
    const { error } = await supabase
      .from('planned_meals')
      .upsert({
        meal_plan_id: input.meal_plan_id,
        meal_date: input.meal_date,
        meal_slot: input.meal_slot,
        title: input.title.trim(),
        servings: input.servings,
        ingredients: input.ingredients as unknown as Exclude<import('./database.types').Json, null>,
      }, { onConflict: 'meal_plan_id,meal_date,meal_slot' })
    if (error) throw error
  }, [session, household])

  const removePlannedMeal = useCallback(async (mealId: string): Promise<void> => {
    if (!supabase || !session?.user || !household) throw new Error('Sign in to manage your meal plan.')
    const { error } = await supabase.from('planned_meals').delete().eq('id', mealId)
    if (error) throw error
  }, [session, household])

  const saveProfileSettings = useCallback(async (input: {
    display_name: string
    preferred_language: 'en' | 'sw'
    shopper_analytics_consent: boolean
  }): Promise<void> => {
    if (!supabase || !session?.user) throw new Error('Sign in to update account settings.')
    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      display_name: input.display_name.trim() || null,
      preferred_language: input.preferred_language,
      shopper_analytics_consent: input.shopper_analytics_consent,
      shopper_analytics_consent_updated_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    if (error) throw error
    setShopperAnalyticsConsent(input.shopper_analytics_consent)
  }, [session])

  return {
    session, household, householdPreferences, accountLoading, accountError, setAccountError, shopperAnalyticsConsent,
    signIn, signUp, signOut, saveHousehold, loadSavedItems, saveItem, removeSavedItem, restoreBasket, loadStoreBaskets, persistBasket,
    loadMealPlans, createMealPlan, savePlannedMeal, removePlannedMeal, saveProfileSettings,
  }
}
