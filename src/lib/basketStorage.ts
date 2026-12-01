export type BasketQuantities = Record<string, number>

export type BasketSnapshot = {
  ownerUserId: string | null
  basket: BasketQuantities
}

const STORAGE_KEY = 'solo-basket:shopper-basket:v2'
const LEGACY_STORAGE_KEY = 'solo-basket:shopper-basket:v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isProductKey(key: string): boolean {
  return /^(demo:[1-9][0-9]*|retailer:[0-9a-f-]{36})$/i.test(key)
}

function parseSnapshot(raw: string): BasketSnapshot | null {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed) || !isRecord(parsed.basket)) return null
  const ownerUserId = parsed.ownerUserId
  if (ownerUserId !== null && typeof ownerUserId !== 'string') return null

  const basket: BasketQuantities = {}
  for (const [rawKey, value] of Object.entries(parsed.basket)) {
    // Migrate the first demo implementation's numeric keys to stable demo keys.
    const key = /^\d+$/.test(rawKey) ? `demo:${rawKey}` : rawKey
    if (isProductKey(key) && Number.isSafeInteger(value) && Number(value) > 0) {
      basket[key] = Math.min(Number(value), 99)
    }
  }
  return { ownerUserId, basket }
}

export function readBasketSnapshot(): BasketSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const current = window.localStorage.getItem(STORAGE_KEY)
    if (current) return parseSnapshot(current)
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!legacy) return null
    const migrated = parseSnapshot(legacy)
    if (migrated) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated))
      window.localStorage.removeItem(LEGACY_STORAGE_KEY)
    }
    return migrated
  } catch {
    return null
  }
}

export function writeBasketSnapshot(snapshot: BasketSnapshot): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // Storage can be unavailable or full; the in-memory basket remains usable.
  }
}


const STORE_STORAGE_KEY = 'solo-basket:store-baskets:v1'

export type StoreBasketSnapshot = {
  ownerUserId: string | null
  baskets: Record<string, BasketQuantities>
}

function isStoreKey(value: string): boolean {
  return value === '__sample__' || /^[0-9a-f-]{36}$/i.test(value)
}

export function readStoreBasketSnapshot(): StoreBasketSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORE_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !isRecord(parsed.baskets)) return null
    const ownerUserId = parsed.ownerUserId
    if (ownerUserId !== null && typeof ownerUserId !== 'string') return null
    const baskets: Record<string, BasketQuantities> = {}
    for (const [storeId, value] of Object.entries(parsed.baskets)) {
      if (!isStoreKey(storeId) || !isRecord(value)) continue
      const basket: BasketQuantities = {}
      for (const [rawKey, quantity] of Object.entries(value)) {
        const key = /^\\d+$/.test(rawKey) ? `demo:${rawKey}` : rawKey
        if (isProductKey(key) && Number.isSafeInteger(quantity) && Number(quantity) > 0) {
          basket[key] = Math.min(Number(quantity), 99)
        }
      }
      if (Object.keys(basket).length) baskets[storeId] = basket
    }
    return { ownerUserId, baskets }
  } catch {
    return null
  }
}

export function writeStoreBasketSnapshot(snapshot: StoreBasketSnapshot): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // Store baskets remain available in memory when browser storage is unavailable.
  }
}
