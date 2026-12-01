export type BasketQuantities = Record<number, number>

export type BasketSnapshot = {
  ownerUserId: string | null
  basket: BasketQuantities
}

const STORAGE_KEY = 'solo-basket:shopper-basket:v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readBasketSnapshot(): BasketSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !isRecord(parsed.basket)) return null
    const ownerUserId = parsed.ownerUserId
    if (ownerUserId !== null && typeof ownerUserId !== 'string') return null

    const basket: BasketQuantities = {}
    for (const [key, value] of Object.entries(parsed.basket)) {
      const id = Number(key)
      if (Number.isSafeInteger(id) && id > 0 && Number.isSafeInteger(value) && Number(value) > 0) {
        basket[id] = Math.min(Number(value), 99)
      }
    }
    return { ownerUserId, basket }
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
