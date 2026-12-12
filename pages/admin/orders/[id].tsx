import type { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useState } from 'react'
import AdminLayout from '../../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState, AdminStatusBadge } from '../../../components/admin/AdminUi'
import {
  adminApi,
  AdminOrder,
  formatNairaFromKobo,
  ORDER_STATUS_TRANSITIONS,
  OrderStatus,
} from '../../../lib/adminApi'
import { ApiError } from '../../../lib/api'
import { NIGERIAN_STATES } from '../../../lib/nigerianStates'

const OrderDetailPage: NextPage = () => {
  const router = useRouter()
  const { id } = router.query
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined
  const [order, setOrder] = useState<AdminOrder | null>(null)
  const [trackingNumber, setTrackingNumber] = useState('')
  const [adminNotes, setAdminNotes] = useState('')
  const [addressDraft, setAddressDraft] = useState({
    deliveryAddress: '',
    deliveryCity: '',
    deliveryState: 'Lagos',
    deliveryPostalCode: '',
  })
  const [loading, setLoading] = useState(true)
  const [savingStatus, setSavingStatus] = useState<OrderStatus | null>(null)
  const [editingAddress, setEditingAddress] = useState(false)
  const [savingAddress, setSavingAddress] = useState(false)
  const [addressSavedMessage, setAddressSavedMessage] = useState('')
  const [error, setError] = useState('')
  const [stockConflict, setStockConflict] = useState<unknown>(null)

  const loadOrder = useCallback(async () => {
    if (!backendToken || typeof id !== 'string') return
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.getOrder(id, backendToken)
      setOrder(result)
      setTrackingNumber(result.trackingNumber || '')
      setAdminNotes(result.adminNotes || '')
      setAddressDraft({
        deliveryAddress: result.deliveryAddress || '',
        deliveryCity: result.deliveryCity || '',
        deliveryState: result.deliveryState || 'Lagos',
        deliveryPostalCode: result.deliveryPostalCode || '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order.')
    } finally {
      setLoading(false)
    }
  }, [backendToken, id])

  async function saveDeliveryAddress() {
    if (!backendToken || !order) return
    setSavingAddress(true)
    setError('')
    setAddressSavedMessage('')
    try {
      const updated = await adminApi.updateOrderDeliveryAddress(order.id, {
        deliveryAddress: addressDraft.deliveryAddress.trim(),
        deliveryCity: addressDraft.deliveryCity.trim(),
        deliveryState: addressDraft.deliveryState,
        deliveryPostalCode: addressDraft.deliveryPostalCode.trim() || null,
      }, backendToken)
      setOrder(updated)
      setAddressDraft({
        deliveryAddress: updated.deliveryAddress || '',
        deliveryCity: updated.deliveryCity || '',
        deliveryState: updated.deliveryState || 'Lagos',
        deliveryPostalCode: updated.deliveryPostalCode || '',
      })
      setEditingAddress(false)
      setAddressSavedMessage('Delivery address saved. The recorded delivery fee and order total are unchanged.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update delivery address.')
    } finally {
      setSavingAddress(false)
    }
  }

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  async function changeStatus(status: OrderStatus) {
    if (!backendToken || !order) return
    if (status === 'shipped' && !trackingNumber.trim()) {
      setError('Enter a tracking number before marking this order as shipped.')
      return
    }
    setSavingStatus(status)
    setError('')
    setStockConflict(null)
    try {
      const updated = await adminApi.updateOrderStatus(order.id, {
        status,
        ...(status === 'shipped' ? { trackingNumber: trackingNumber.trim() } : {}),
        ...(adminNotes.trim() ? { adminNotes: adminNotes.trim() } : {}),
      }, backendToken)
      setOrder(updated)
      setTrackingNumber(updated.trackingNumber || '')
      setAdminNotes(updated.adminNotes || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order status.')
      if (err instanceof ApiError && err.status === 409) {
        setStockConflict(err.details?.items ?? err.details ?? null)
      }
    } finally {
      setSavingStatus(null)
    }
  }

  return (
    <AdminLayout
      title={order?.orderNumber || (order ? `Order ${order.id}` : 'Order details')}
      subtitle="Fulfilment"
      actions={<Link href="/admin/orders" className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Back to orders</Link>}
    >
      {loading ? <AdminLoadingState label="Loading order details..." /> : !order ? <AdminErrorBanner message={error || 'Order not found.'} /> : (
        <div className="space-y-5">
          <AdminErrorBanner message={error} />
          {stockConflict !== null && (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">There is not enough stock to mark this order paid.</p>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs">{JSON.stringify(stockConflict, null, 2)}</pre>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                  <p className="text-xs text-gray-500">Placed {new Date(order.createdAt).toLocaleString()}</p>
                  <h2 className="mt-1 text-lg font-semibold text-gray-900">Line items</h2>
                </div>
                <AdminStatusBadge status={order.status} />
              </div>
              <div className="divide-y divide-gray-100">
                {(order.items || []).map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <p className="font-medium text-gray-900">{item.productName}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {[item.sku, item.variantDescription].filter(Boolean).join(' · ')} · Qty {item.quantity}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">{formatNairaFromKobo(item.priceKoboPerUnit)} each</p>
                    </div>
                    <p className="whitespace-nowrap font-medium text-gray-900">{formatNairaFromKobo(item.totalKobo)}</p>
                  </div>
                ))}
                {(order.items || []).length === 0 && <p className="py-5 text-sm text-gray-500">No line items returned.</p>}
              </div>
              <dl className="space-y-2 border-t border-gray-100 pt-4 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-gray-600">Subtotal</dt><dd>{formatNairaFromKobo(order.subtotalKobo)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-gray-600">Delivery fee</dt><dd>{formatNairaFromKobo(order.deliveryFeeKobo)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-gray-600">Discount{order.couponCode ? ` · ${order.couponCode}` : ''}</dt><dd>-{formatNairaFromKobo(order.discountKobo)}</dd></div>
                <div className="flex justify-between gap-4 border-t border-gray-100 pt-3 text-base font-semibold text-gray-900"><dt>Total</dt><dd>{formatNairaFromKobo(order.totalKobo)}</dd></div>
              </dl>
            </section>

            <div className="space-y-5">
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-gray-900">Customer & delivery</h2>
                  {!editingAddress && (
                    <button
                      type="button"
                      onClick={() => {
                        setAddressSavedMessage('')
                        setError('')
                        setEditingAddress(true)
                      }}
                      className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Edit address
                    </button>
                  )}
                </div>
                <p className="mt-3 font-medium text-gray-900">{[order.customerFirstName, order.customerLastName].filter(Boolean).join(' ') || 'Customer'}</p>
                <p className="text-sm text-gray-600">{order.customerEmail || 'No email'}</p>
                {order.customerPhone && <p className="text-sm text-gray-600">{order.customerPhone}</p>}
                {addressSavedMessage && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{addressSavedMessage}</p>}
                {editingAddress ? (
                  <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
                    <p className="text-xs text-gray-500">Address changes do not recalculate this order&apos;s recorded delivery fee or total.</p>
                    <div>
                      <label htmlFor="delivery-address" className="mb-1 block text-sm font-medium text-gray-700">Street address</label>
                      <textarea
                        id="delivery-address"
                        rows={2}
                        value={addressDraft.deliveryAddress}
                        onChange={(event) => setAddressDraft((current) => ({ ...current, deliveryAddress: event.target.value }))}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="delivery-city" className="mb-1 block text-sm font-medium text-gray-700">City</label>
                      <input
                        id="delivery-city"
                        value={addressDraft.deliveryCity}
                        onChange={(event) => setAddressDraft((current) => ({ ...current, deliveryCity: event.target.value }))}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="delivery-state" className="mb-1 block text-sm font-medium text-gray-700">State</label>
                      <select
                        id="delivery-state"
                        value={addressDraft.deliveryState}
                        onChange={(event) => setAddressDraft((current) => ({ ...current, deliveryState: event.target.value }))}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                      >
                        {NIGERIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="delivery-postal-code" className="mb-1 block text-sm font-medium text-gray-700">Postal code (optional)</label>
                      <input
                        id="delivery-postal-code"
                        value={addressDraft.deliveryPostalCode}
                        onChange={(event) => setAddressDraft((current) => ({ ...current, deliveryPostalCode: event.target.value }))}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAddressDraft({
                            deliveryAddress: order.deliveryAddress || '',
                            deliveryCity: order.deliveryCity || '',
                            deliveryState: order.deliveryState || 'Lagos',
                            deliveryPostalCode: order.deliveryPostalCode || '',
                          })
                          setEditingAddress(false)
                        }}
                        disabled={savingAddress}
                        className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveDeliveryAddress}
                        disabled={savingAddress}
                        className="rounded-lg bg-black px-3 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {savingAddress ? 'Saving...' : 'Save address'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <address className="mt-4 whitespace-pre-line border-t border-gray-100 pt-4 text-sm not-italic leading-6 text-gray-700">
                    {[order.deliveryAddress, order.deliveryCity, order.deliveryState, order.deliveryPostalCode].filter(Boolean).join(', ') || 'No delivery address provided'}
                  </address>
                )}
                {order.trackingNumber && <p className="mt-3 text-sm text-gray-700">Tracking: <span className="font-medium">{order.trackingNumber}</span></p>}
              </section>

              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-gray-900">Timeline</h2>
                <dl className="mt-3 space-y-2 text-sm">
                  {[
                    ['Created', order.createdAt],
                    ['Paid', order.paidAt],
                    ['Shipped', order.shippedAt],
                    ['Delivered', order.deliveredAt],
                  ].map(([label, date]) => date && <div key={label} className="flex justify-between gap-3"><dt className="text-gray-500">{label}</dt><dd className="text-right text-gray-800">{new Date(date).toLocaleString()}</dd></div>)}
                </dl>
              </section>
            </div>
          </div>

          {ORDER_STATUS_TRANSITIONS[order.status]?.length > 0 && (
            <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Update status</h2>
                <p className="mt-1 text-xs text-gray-500">Only transitions allowed from the current status are available.</p>
              </div>
              {ORDER_STATUS_TRANSITIONS[order.status].includes('shipped') && (
                <div className="max-w-md">
                  <label htmlFor="tracking-number" className="mb-1 block text-sm font-medium text-gray-700">Tracking number</label>
                  <input id="tracking-number" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
                </div>
              )}
              <div className="max-w-xl">
                <label htmlFor="admin-notes" className="mb-1 block text-sm font-medium text-gray-700">Admin notes</label>
                <textarea id="admin-notes" rows={2} value={adminNotes} onChange={(event) => setAdminNotes(event.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
              </div>
              <div className="flex flex-wrap gap-2">
                {ORDER_STATUS_TRANSITIONS[order.status].map((nextStatus) => (
                  <button key={nextStatus} type="button" disabled={savingStatus !== null} onClick={() => changeStatus(nextStatus)} className={`rounded-lg px-3.5 py-2 text-sm font-semibold capitalize disabled:opacity-60 ${nextStatus === 'cancelled' || nextStatus === 'refunded' ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100' : 'bg-black text-white hover:bg-gray-800'}`}>
                    {savingStatus === nextStatus ? 'Saving...' : `Mark ${nextStatus}`}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </AdminLayout>
  )
}

export default OrderDetailPage