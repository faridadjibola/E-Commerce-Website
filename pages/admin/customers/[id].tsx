import type { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useState } from 'react'
import AdminLayout from '../../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState, AdminStatusBadge } from '../../../components/admin/AdminUi'
import { adminApi, AdminCustomer, formatNairaFromKobo } from '../../../lib/adminApi'

const CustomerDetailPage: NextPage = () => {
  const router = useRouter()
  const { id } = router.query
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined
  const [customer, setCustomer] = useState<AdminCustomer | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadCustomer = useCallback(async () => {
    if (!backendToken || typeof id !== 'string') return
    setLoading(true)
    setError('')
    try {
      setCustomer(await adminApi.getCustomer(id, backendToken))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer.')
    } finally {
      setLoading(false)
    }
  }, [backendToken, id])

  useEffect(() => {
    loadCustomer()
  }, [loadCustomer])

  const fullName = [customer?.firstName, customer?.lastName].filter(Boolean).join(' ') || customer?.name || ''

  return (
    <AdminLayout
      title={customer ? fullName || customer.email : 'Customer details'}
      subtitle="Customer"
      actions={<Link href="/admin/customers" className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Back to customers</Link>}
    >
      {loading ? <AdminLoadingState label="Loading customer history..." /> : !customer ? <AdminErrorBanner message={error || 'Customer not found.'} /> : (
        <div className="space-y-5">
          <AdminErrorBanner message={error} />
          <section className="grid gap-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><p className="text-xs font-medium uppercase text-gray-500">Email</p><p className="mt-1 break-all text-sm font-medium text-gray-900">{customer.email}</p></div>
            <div><p className="text-xs font-medium uppercase text-gray-500">Phone</p><p className="mt-1 text-sm text-gray-900">{customer.phone || '—'}</p></div>
            <div><p className="text-xs font-medium uppercase text-gray-500">Orders</p><p className="mt-1 text-sm text-gray-900">{customer.orderCount ?? customer.orders?.length ?? 0}</p></div>
            <div><p className="text-xs font-medium uppercase text-gray-500">Total spent</p><p className="mt-1 text-sm font-semibold text-gray-900">{formatNairaFromKobo(customer.totalSpentKobo)}</p></div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="text-base font-semibold text-gray-900">Order history</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                  <tr><th className="px-4 py-3 font-medium">Order</th><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Items</th><th className="px-4 py-3 font-medium">Total</th><th className="px-4 py-3 font-medium">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(customer.orders || []).length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-500">No order history available.</td></tr>
                  ) : customer.orders?.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3"><Link href={`/admin/orders/${order.id}`} className="font-medium text-gray-900 underline underline-offset-2">{order.orderNumber || order.id}</Link></td>
                      <td className="whitespace-nowrap px-4 py-3">{new Date(order.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3">{order.items?.reduce((total, item) => total + item.quantity, 0) ?? 0}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">{formatNairaFromKobo(order.totalKobo)}</td>
                      <td className="px-4 py-3"><AdminStatusBadge status={order.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </AdminLayout>
  )
}

export default CustomerDetailPage