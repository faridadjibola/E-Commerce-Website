import { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import api from '../../lib/api'
import { Order } from '../../types/api'

const CheckoutComplete: NextPage = () => {
  const router = useRouter()
  const { data: session, status } = useSession()
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const refreshOrder = useCallback(async (): Promise<Order | null> => {
    if (!session?.backendToken || !router.isReady) return null

    const queryOrderId = typeof router.query.orderId === 'string' ? router.query.orderId : ''
    const orderId = queryOrderId || window.sessionStorage.getItem('checkoutOrderId') || ''
    if (!orderId) {
      setError('We could not identify the order to check. Open your order history to confirm its status.')
      setLoading(false)
      return null
    }

    try {
      const result = await api.getOrder(orderId, session.backendToken)
      setOrder(result)
      setError('')
      if (result.status.toLowerCase() === 'paid') {
        await api.clearCart(session.backendToken)
        window.sessionStorage.removeItem('checkoutOrderId')
      }
      return result
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not verify the order status.')
      return null
    } finally {
      setLoading(false)
    }
  }, [router.isReady, router.query.orderId, session?.backendToken])

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}`)
      return
    }
    if (status === 'authenticated' && !session?.backendToken) {
      router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}`)
      return
    }
    if (status !== 'authenticated' || !router.isReady) return

    let active = true
    let attempts = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const check = async () => {
      const currentOrder = await refreshOrder()
      if (!active) return
      attempts += 1
      if (attempts < 6 && currentOrder?.status.toLowerCase() !== 'paid') {
        timer = setTimeout(check, 3000)
      }
    }

    check()
    return () => {
      active = false
      if (timer) clearTimeout(timer)
    }
  }, [status, router, session?.backendToken, refreshOrder])

  if (status === 'loading' || loading) {
    return <p role="status" className="text-sm text-gray-600">Checking your payment status…</p>
  }

  const isPaid = order?.status.toLowerCase() === 'paid'

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-[22px] border border-gray-200 bg-white p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Checkout complete</p>
      <h1 className="text-2xl font-bold tracking-tight text-gray-900">
        {isPaid ? 'Payment confirmed' : 'Payment status'}
      </h1>
      {order ? (
        <div className="space-y-2 text-sm text-gray-700">
          <p>Order #{order.id}</p>
          <p>Total: ₦{order.total.toLocaleString()}</p>
          <p>Status: <span className="font-semibold">{order.status}</span></p>
          {!isPaid && <p>Your payment is not confirmed yet. You can refresh to check again.</p>}
        </div>
      ) : (
        <p className="text-sm text-gray-700">We could not load an order status.</p>
      )}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!isPaid && (
        <button
          type="button"
          onClick={() => { setLoading(true); void refreshOrder() }}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 px-4 text-sm font-medium text-gray-900 hover:bg-white"
        >
          Refresh payment status
        </button>
      )}
      <Link href="/account/orders" className="block text-sm font-medium text-gray-900 underline">
        View your orders
      </Link>
    </div>
  )
}

export default CheckoutComplete
