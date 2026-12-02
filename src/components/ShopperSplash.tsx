import { useEffect, useRef } from 'react'
import { ShoppingBasket } from 'lucide-react'

type Props = {
  isReady: boolean
  onFinish: () => void
}

/**
 * The shopper application is mounted behind this overlay. Keep the short
 * brand introduction visible while the initial catalogue/account state loads,
 * with a maximum wait so a slow network never traps the customer.
 */
export default function ShopperSplash({ isReady, onFinish }: Props) {
  const startedAt = useRef(Date.now())

  useEffect(() => {
    const fallback = window.setTimeout(onFinish, 2600)
    return () => window.clearTimeout(fallback)
  }, [onFinish])

  useEffect(() => {
    if (!isReady) return
    const elapsed = Date.now() - startedAt.current
    const remaining = Math.max(0, 950 - elapsed)
    const readyTimer = window.setTimeout(onFinish, remaining)
    return () => window.clearTimeout(readyTimer)
  }, [isReady, onFinish])

  return (
    <div className="shopper-splash" role="status" aria-label="Loading Solo Basket">
      <div className="shopper-splash-orbit shopper-splash-orbit-one" />
      <div className="shopper-splash-orbit shopper-splash-orbit-two" />
      <div className="shopper-splash-content">
        <span className="shopper-splash-mark"><ShoppingBasket size={27} strokeWidth={1.8} /></span>
        <span className="shopper-splash-wordmark">solo basket</span>
        <h1>One marketplace.<br /><em>More ways to shop.</em></h1>
        <p>Discover stores and experiences for every part of life.</p>
        <span className="shopper-splash-loader"><i /></span>
        <small>DISCOVER · CHOOSE · SHOP</small>
      </div>
    </div>
  )
}
