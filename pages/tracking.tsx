import type { NextPage } from 'next'
import { FormEvent, useState } from 'react'
import PageMeta from '../components/PageMeta'
import { BACKEND_BASE_URL } from '../lib/backendConfig'

type TrackingResult = {
  orderNumber: string
  status: string
  trackingNumber?: string | null
  createdAt?: string
  shippedAt?: string | null
  deliveredAt?: string | null
}

const Tracking: NextPage = () => {
  const [orderNumber, setOrderNumber] = useState('')
  const [email, setEmail] = useState('')
  const [order, setOrder] = useState<TrackingResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setOrder(null)
    setLoading(true)
    try {
      const response = await fetch(`${BACKEND_BASE_URL}/tracking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: orderNumber.trim(),
          email: email.trim().toLowerCase(),
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 404) throw new Error('Order tracking is not available yet. Please contact support for an update.')
        throw new Error(body.message || body.error || 'Order tracking is temporarily unavailable.')
      }
      const result = body?.data ?? body
      if (typeof result?.orderNumber !== 'string' || typeof result?.status !== 'string') {
        throw new Error('The tracking service returned an invalid response.')
      }
      setOrder(result as TrackingResult)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Order tracking is temporarily unavailable.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageMeta title="Track Your Order" description="Check the latest status of your Tochiwears order using your order number and checkout email." canonicalPath="/tracking" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Order support</p>
        <h1 className="mt-2 text-3xl font-semibold">Track your order</h1>
        <p className="mt-2 text-gray-700">Enter the order number and email address used at checkout to check your order status.</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div>
          <label htmlFor="tracking-order-number" className="mb-1 block text-sm font-medium text-gray-800">Order number</label>
          <input id="tracking-order-number" name="orderNumber" required value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} autoComplete="off" className="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-sm" />
        </div>
        <div>
          <label htmlFor="tracking-email" className="mb-1 block text-sm font-medium text-gray-800">Checkout email</label>
          <input id="tracking-email" name="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-sm" />
        </div>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <button type="submit" disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-4 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-60">
          {loading ? 'Checking order...' : 'Track order'}
        </button>
      </form>
      {order && (
        <section aria-live="polite" className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Order {order.orderNumber}</h2>
          <p className="mt-2 text-sm text-gray-700">Status: <span className="font-semibold capitalize">{order.status.replace(/_/g, ' ')}</span></p>
          {order.trackingNumber && <p className="mt-2 text-sm text-gray-700">Tracking number: <span className="font-medium">{order.trackingNumber}</span></p>}
          {order.createdAt && <p className="mt-2 text-sm text-gray-600">Placed {new Date(order.createdAt).toLocaleDateString()}</p>}
        </section>
      )}
      <p className="text-sm text-gray-600">Need help? Contact <a className="underline" href="mailto:hello@tochiwears.com">Tochiwears support</a>.</p>
    </div>
  )
}

export default Tracking
