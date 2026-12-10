import type { NextPage } from 'next'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import AdminLayout from '../../../components/admin/AdminLayout'
import {
  AdminErrorBanner,
  AdminLoadingState,
  AdminPagination,
  AdminStatusBadge,
} from '../../../components/admin/AdminUi'
import {
  adminApi,
  AdminOrder,
  formatNairaFromKobo,
  OrderStatus,
  PaginationMeta,
} from '../../../lib/adminApi'
import { serializeOrdersCsv } from '../../../lib/ordersCsv'

const STATUS_TABS: { value: '' | OrderStatus; label: string }[] = [
  { value: '', label: 'All orders' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
]

const AdminOrdersPage: NextPage = () => {
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [status, setStatus] = useState<'' | OrderStatus>('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const loadOrders = useCallback(async () => {
    if (!backendToken) return
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.getOrders({ status: status || undefined, page, limit: 20 }, backendToken)
      setOrders(result.data)
      setPagination(result.pagination)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.')
    } finally {
      setLoading(false)
    }
  }, [backendToken, page, status])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  async function exportOrders() {
    if (!backendToken) {
      setExportError('Your admin session has expired. Sign in again to export orders.')
      return
    }

    setExporting(true)
    setExportError('')
    try {
      const allOrders: AdminOrder[] = []
      const limit = 100
      let pageNumber = 1
      let total = Number.POSITIVE_INFINITY

      while (allOrders.length < total) {
        const result = await adminApi.getOrders({
          status: status || undefined,
          page: pageNumber,
          limit,
        }, backendToken)
        allOrders.push(...result.data)
        total = result.pagination.total
        if (
          result.data.length === 0 ||
          result.data.length < result.pagination.limit ||
          allOrders.length >= total
        ) break
        pageNumber += 1
      }

      if (allOrders.length === 0) {
        setExportError('There are no orders to export for this filter.')
        return
      }

      const blob = new Blob([`\uFEFF${serializeOrdersCsv(allOrders)}`], { type: 'text/csv;charset=utf-8' })
      const downloadUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = `tochiwears-orders-${status || 'all'}-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0)
    } catch (exportRequestError) {
      setExportError(exportRequestError instanceof Error ? exportRequestError.message : 'Unable to export orders.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <AdminLayout
      title="Orders"
      subtitle="Fulfilment"
      actions={
        <button
          type="button"
          onClick={exportOrders}
          disabled={exporting || loading}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-gray-950 px-4 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {exporting
            ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Preparing CSV…</>
            : <><Download className="h-4 w-4" aria-hidden="true" /> Export orders</>}
        </button>
      }
    >
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => {
              setStatus(tab.value)
              setPage(1)
            }}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              status === tab.value ? 'bg-black text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AdminErrorBanner message={error} />
      <AdminErrorBanner message={exportError} />
      <p className="text-xs text-gray-500">Exports include customer contact and delivery details. Store downloaded files securely.</p>
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <AdminLoadingState label="Loading orders..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No orders found.</td></tr>
                  ) : orders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-semibold text-gray-900">{order.orderNumber || order.id}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">
                          {[order.customerFirstName, order.customerLastName].filter(Boolean).join(' ') || 'Customer'}
                        </div>
                        <div className="text-xs text-gray-500">{order.customerEmail || 'No email'}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                        {formatNairaFromKobo(order.totalKobo)}
                      </td>
                      <td className="px-4 py-3"><AdminStatusBadge status={order.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/admin/orders/${order.id}`} className="font-medium text-gray-900 underline underline-offset-2">
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <AdminPagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>
    </AdminLayout>
  )
}

export default AdminOrdersPage