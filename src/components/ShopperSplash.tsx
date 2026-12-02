import { useEffect } from 'react'
import { ShoppingBasket } from 'lucide-react'

type Props = {
  onFinish: () => void
}

/**
 * Short first-visit introduction. The shopper application mounts behind this
 * overlay, so catalogue and account requests can load during the transition.
 */
export default function ShopperSplash({ onFinish }: Props) {
  useEffect(() => {
    const timeout = window.setTimeout(onFinish, 1450)
    return () => window.clearTimeout(timeout)
  }, [onFinish])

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
