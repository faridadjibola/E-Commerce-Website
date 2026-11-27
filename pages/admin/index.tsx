import { NextPage } from 'next'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState, AdminStatusBadge } from '../../components/admin/AdminUi'
import {
  adminApi,
  AdminOrder,
  AdminStats,
  formatNairaFromKobo,
  LowStockItem,
} from '../../lib/adminApi'

const AdminOverviewPage: NextPage = () => {
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [lowStock, setLowStock] = useState<LowStockItem[]>([])
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!backendToken) return
    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const [statsRes, lowStockRes, ordersRes] = await Promise.all([
          adminApi.getStats(backendToken),
          adminApi.getLowStockInventory(backendToken),
          adminApi.getOrders({ limit: 5, page: 1 }, backendToken),
        ])
        if (cancelled) return
        setStats(statsRes)
        setLowStock(lowStockRes)
        setRecentOrders(ordersRes.data)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load dashboard overview.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [backendToken])

  const cards = stats
    ? [
        { label: 'Revenue', value: formatNairaFromKobo(stats.revenueKobo), accent: 'bg-black text-white' },
        { label: 'Total Orders', value: String(stats.totalOrders), accent: 'bg-white text-gray-900' },
        { label: 'Pending Orders', value: String(stats.pendingOrders), accent: 'bg-amber-50 text-amber-900' },
        { label: 'Orders to Fulfil', value: String(stats.ordersToFulfil), accent: 'bg-blue-50 text-blue-900' },
        { label: 'Customers', value: String(stats.totalCustomers), accent: 'bg-white text-gray-900' },
        { label: 'Products', value: String(stats.totalProducts), accent: 'bg-white text-gray-900' },
        { label: 'Total Stock', value: String(stats.totalStock), accent: 'bg-emerald-50 text-emerald-900' },
        {
          label: 'Low-Stock Count',
          value: String(stats.lowStockCount),
          accent: stats.lowStockCount > 0 ? 'bg-red-50 text-red-900' : 'bg-white text-gray-900',
        },
      ]
    : []

  return (
    <AdminLayout
      title="Admin Dashboard"
      subtitle="Overview"
      actions={
        <Link
          href="/admin/products/create"
          className="inline-flex items-center justify-center rounded-xl bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
        >
          New product
        </Link>
      }
    >
      <AdminErrorBanner message={error} />

      {loading ? (
        <AdminLoadingState label="Loading store overview..." />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <div
                key={card.label}
                className={`rounded-2xl border border-gray-200 p-4 shadow-sm ${card.accent}`}
              >
                <div className="text-xs font-medium uppercase tracking-[0.14em] opacity-75">
                  {card.label}
                </div>
                <div className="mt-2 text-2xl font-semibold sm:text-3xl">{card.value}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Low-stock variants</h2>
                <Link href="/admin/products" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                  Manage products
                </Link>
              </div>

              {lowStock.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-sm text-gray-600">
                  All variants are above their low-stock threshold.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                    <thead className="text-xs uppercase tracking-wider text-gray-500">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Product / SKU</th>
                        <th className="py-2 pr-3 font-medium">Available</th>
                        <th className="py-2 pr-3 font-medium">Threshold</th>
                        <th className="py-2 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {lowStock.map((item) => {
                        const qty = item.availableQty ?? item.onHand ?? 0
                        return (
                          <tr key={item.variantId}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-gray-900">{item.productName || 'Product'}</div>
                              <div className="text-xs text-gray-500">
                                {item.sku}
                                {item.colour ? ` · ${item.colour}` : ''}
                                {item.size ? ` · ${item.size}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                                {qty}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-gray-600">{item.lowStockThreshold ?? 5}</td>
                            <td className="py-2.5 text-right">
                              <Link
                                href={`/admin/products/${item.productId}`}
                                className="text-xs font-medium text-gray-900 underline underline-offset-2 hover:text-gray-700"
                              >
                                Restock
                              </Link>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Recent orders</h2>
                <Link href="/admin/orders" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                  View all
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-sm text-gray-600">
                  No orders yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {recentOrders.map((order) => (
                    <Link
                      key={order.id}
                      href={`/admin/orders/${order.id}`}
                      className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 transition hover:bg-gray-100 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="text-sm font-semibold text-gray-900">
                          {order.orderNumber || order.id}
                        </div>
                        <div className="text-xs text-gray-600">
                          {[order.customerFirstName, order.customerLastName].filter(Boolean).join(' ') ||
                            order.customerEmail ||
                            'Customer'}{' '}
                          · {new Date(order.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-gray-900">
                          {formatNairaFromKobo(order.totalKobo)}
                        </span>
                        <AdminStatusBadge status={order.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}

export default AdminOverviewPage
