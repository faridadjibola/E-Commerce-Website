import type { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { LoaderCircle, Mail, MessageCircle, Printer, RefreshCw, ShieldCheck } from 'lucide-react'
import api from '../../lib/api'
import type { Order } from '../../types/api'
import PageMeta from '../../components/PageMeta'

const WHATSAPP_URL = 'https://wa.me/message/HLJIV7IE6GKAG1'
const SUPPORT_EMAIL = 'hello@tochiwears.com'
const SUPPORT_PHONE = '+2349027951472'
const formatNaira = (amount: number) => `₦${amount.toLocaleString('en-NG')}`
const FAILED_STATUSES = new Set(['failed', 'declined', 'cancelled', 'canceled', 'abandoned'])

const CheckoutComplete: NextPage = () => {
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retrying, setRetrying] = useState(false)
  const clearedOrder = useRef('')

  const orderIdFromQuery = typeof router.query.orderId === 'string' ? router.query.orderId : ''
  const refreshOrder = useCallback(async (): Promise<Order | null> => {
    if (!session?.backendToken || !router.isReady) return null

    const orderId = orderIdFromQuery || window.sessionStorage.getItem('checkoutOrderId') || ''
    if (!orderId) {
      setError('We could not identify this order. Check your order history or contact support.')
      setLoading(false)
      return null
    }

    try {
      const verifiedOrder = await api.getOrder(orderId, session.backendToken)
      setOrder(verifiedOrder)
      setError('')
      if (verifiedOrder.status.toLowerCase() === 'paid' && clearedOrder.current !== verifiedOrder.id) {
        clearedOrder.current = verifiedOrder.id
        window.sessionStorage.removeItem('checkoutOrderId')
        try {
          await api.clearCart(session.backendToken)
        } catch {
          setError('Payment is confirmed, but we could not refresh your bag. Your order is safe.')
        }
      }
      return verifiedOrder
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'We could not verify the order status.')
      return null
    } finally {
      setLoading(false)
    }
  }, [orderIdFromQuery, router.isReady, session?.backendToken])

  useEffect(() => {
    if (sessionStatus === 'unauthenticated') {
      router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}`)
      return
    }
    if (sessionStatus === 'authenticated' && !session?.backendToken) {
      router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}`)
      return
    }
    if (sessionStatus !== 'authenticated' || !router.isReady) return

    let active = true
    let attempts = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = async () => {
      const verifiedOrder = await refreshOrder()
      if (!active) return
      attempts += 1
      if (attempts < 6 && verifiedOrder?.status.toLowerCase() !== 'paid') {
        timer = setTimeout(check, 3000)
      }
    }

    void check()
    return () => {
      active = false
      if (timer) clearTimeout(timer)
    }
  }, [sessionStatus, router, router.isReady, router.asPath, session?.backendToken, refreshOrder])

  async function tryAgain() {
    if (!order || !session?.backendToken || retrying) return
    setRetrying(true)
    setError('')
    try {
      const currentOrder = await api.getOrder(order.id, session.backendToken)
      setOrder(currentOrder)
      if (currentOrder.status.toLowerCase() === 'paid') return

      const callbackUrl = `${window.location.origin}/checkout/complete?orderId=${encodeURIComponent(order.id)}`
      const payment = await api.payOrder(order.id, callbackUrl, session.backendToken)
      window.location.assign(payment.authorization_url)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'We could not restart payment. Please try again.')
    } finally {
      setRetrying(false)
    }
  }

  if (sessionStatus === 'loading' || loading) {
    return (
      <div role="status" className="flex min-h-56 items-center justify-center gap-3 text-sm text-gray-600">
        <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
        Verifying your payment with our secure server…
      </div>
    )
  }

  const isPaid = order?.status.toLowerCase() === 'paid'
  const isFailed = Boolean(order && FAILED_STATUSES.has(order.status.toLowerCase()))
  const orderDate = order?.paidAt || order?.createdAt
  const formattedDate = orderDate && !Number.isNaN(Date.parse(orderDate))
    ? new Date(orderDate).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Pending confirmation'
  const customerEmail = order?.customerEmail || session?.user?.email || 'your email address'

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-1 py-5 sm:px-0 sm:py-10">
      <PageMeta title="Order Confirmation" description="Check the payment confirmation and receipt details for your Tochiwears order." canonicalPath="/checkout/complete" noindex />
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          {isPaid ? (
            <div className="success-check flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700" aria-hidden="true">
              <svg viewBox="0 0 48 48" className="h-10 w-10 fill-none">
                <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2" opacity=".22" />
                <path className="success-checkmark" d="m14 24 7 7 14-15" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          ) : isFailed ? (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-2xl font-semibold text-red-700" aria-hidden="true">!</div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-700" aria-hidden="true">
              <LoaderCircle className="h-8 w-8 animate-spin" />
            </div>
          )}

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Tochiwears order update</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl">
            {isPaid ? 'Payment successful' : isFailed ? 'Payment unsuccessful' : 'Payment pending'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-gray-600">
            {isPaid
              ? 'Your payment has been verified by our secure server. We’re preparing your order now.'
              : isFailed
                ? 'Your payment was not completed. Your order is still here, and you can safely try again.'
                : 'We’re waiting for Paystack to confirm your payment. This page checks your order directly with our server.'}
          </p>
        </div>

        {order ? (
          <div className="mt-7">
            <dl className="grid gap-3 rounded-xl bg-gray-50 p-4 text-sm sm:grid-cols-2 sm:p-5">
              <div><dt className="text-gray-500">Order number</dt><dd className="mt-1 break-all font-semibold text-gray-900">#{order.id}</dd></div>
              <div><dt className="text-gray-500">{isPaid ? 'Amount paid' : 'Order total'}</dt><dd className="mt-1 font-semibold text-gray-900">{formatNaira(order.total)}</dd></div>
              <div><dt className="text-gray-500">Payment method</dt><dd className="mt-1 font-medium capitalize text-gray-900">{order.payment?.method || 'Paystack'}</dd></div>
              <div><dt className="text-gray-500">Date and time</dt><dd className="mt-1 font-medium text-gray-900">{formattedDate}</dd></div>
            </dl>

            {isPaid && (
              <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {order.receiptSentAt
                  ? `Your receipt was sent to ${customerEmail}.`
                  : `Your payment is confirmed. Your receipt will be sent to ${customerEmail}.`}
              </p>
            )}

            {order.items.length > 0 && (
              <section className="mt-6" aria-labelledby="recap-heading">
                <h2 id="recap-heading" className="font-semibold text-gray-950">Order recap</h2>
                <ul className="mt-3 divide-y divide-gray-100 border-y border-gray-100">
                  {order.items.map((item, index) => (
                    <li key={`${item.productId}-${index}`} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span className="min-w-0 text-gray-700">{item.name} <span className="text-gray-500">× {item.quantity}</span></span>
                      <span className="shrink-0 font-medium text-gray-900">{formatNaira(item.price * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4 text-gray-600"><dt>Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
                  <div className="flex justify-between gap-4 text-gray-600"><dt>Delivery</dt><dd>{formatNaira(order.deliveryFee)}</dd></div>
                  <div className="flex justify-between gap-4 border-t border-gray-100 pt-3 font-semibold text-gray-950"><dt>Total</dt><dd>{formatNaira(order.total)}</dd></div>
                </dl>
              </section>
            )}

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-gray-200 p-4 text-sm text-gray-700">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <p>{isPaid ? 'Next: we’ll prepare your items and send tracking details when your order ships. Delivery typically takes 3–7 business days.' : 'Your order will remain pending until the payment provider confirms it. You can refresh this status or try the payment again.'}</p>
            </div>
            {isPaid && (
              <Link
                href={`/account/orders/${encodeURIComponent(order.id)}`}
                className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2"
              >
                Track your order
              </Link>
            )}
          </div>
        ) : (
          <p className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
            We could not load an order status. No payment is considered successful until the backend confirms it.
          </p>
        )}

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {isPaid ? (
            <button type="button" onClick={() => window.print()} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
              <Printer className="h-4 w-4" aria-hidden="true" /> Download receipt (PDF)
            </button>
          ) : (
            <>
              {order && (
                <button type="button" onClick={() => void tryAgain()} disabled={retrying} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gray-950 px-4 text-sm font-semibold text-white transition hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
                  {retrying ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  {retrying ? 'Connecting…' : 'Try again'}
                </button>
              )}
              <button type="button" onClick={() => { setLoading(true); void refreshOrder() }} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Check payment status
              </button>
            </>
          )}
          <Link href="/shop" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
            Continue shopping
          </Link>
        </div>
        <p className="mt-3 text-center text-xs text-gray-500">For PDF download, choose “Save as PDF” in your browser’s print dialog.</p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
        <div>
          <h2 className="font-semibold text-gray-950">Need a hand?</h2>
          <p className="mt-1 text-sm text-gray-600">Our team can help with your order or payment.</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-3 sm:mt-0">
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-medium text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Contact support
          </a>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-medium text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
            <Mail className="h-4 w-4" aria-hidden="true" /> {SUPPORT_EMAIL}
          </a>
          <a href={`tel:${SUPPORT_PHONE}`} className="sr-only">Call Tochiwears support</a>
        </div>
        <style jsx global>{`
          .success-check {
            animation: success-pop 420ms ease-out both;
          }
          .success-checkmark {
            stroke-dasharray: 30;
            stroke-dashoffset: 30;
            animation: success-draw 520ms 180ms ease-out forwards;
          }
          @keyframes success-pop {
            from { opacity: 0; transform: scale(.75); }
            to { opacity: 1; transform: scale(1); }
          }
          @keyframes success-draw {
            to { stroke-dashoffset: 0; }
          }
          @media (prefers-reduced-motion: reduce) {
            .success-check, .success-checkmark { animation: none; }
            .success-checkmark { stroke-dashoffset: 0; }
          }
          @media print {
            body * { visibility: hidden; }
            main, main * { visibility: visible; }
            main { position: absolute; inset: 0; max-width: none; padding: 0; }
            main > section:last-child { display: none; }
            button, a { display: none !important; }
          }
        `}</style>
      </section>
    </main>
  )
}

export default CheckoutComplete
