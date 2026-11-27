import type { NextPage } from 'next'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useState } from 'react'
import AdminLayout from '../../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState, AdminPagination } from '../../../components/admin/AdminUi'
import { adminApi, AdminCustomer, formatNairaFromKobo, PaginationMeta } from '../../../lib/adminApi'

const AdminCustomersPage: NextPage = () => {
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadCustomers = useCallback(async () => {
    if (!backendToken) return
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.getCustomers({ search: search.trim() || undefined, page, limit: 20 }, backendToken)
      setCustomers(result.data)
      setPagination(result.pagination)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customers.')
    } finally {
      setLoading(false)
    }
  }, [backendToken, page, search])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  return (
    <AdminLayout title="Customers" subtitle="Relationships">
      <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        <label htmlFor="customer-search" className="sr-only">Search customers</label>
        <input
          id="customer-search"
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
          placeholder="Search name, email or phone..."
          className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white sm:max-w-sm"
        />
      </div>
      <AdminErrorBanner message={error} />
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <AdminLoadingState label="Loading customers..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Phone</th>
                    <th className="px-4 py-3 font-medium">Orders</th>
                    <th className="px-4 py-3 font-medium">Total spent</th>
                    <th className="px-4 py-3 font-medium">Last order</th>
                    <th className="px-4 py-3 text-right font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {customers.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No customers found.</td></tr>
                  ) : customers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">
                          {[customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.name || 'Customer'}
                        </div>
                        <div className="text-xs text-gray-500">{customer.email}</div>
                      </td>
                      <td className="px-4 py-3">{customer.phone || '—'}</td>
                      <td className="px-4 py-3">{customer.orderCount ?? 0}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                        {formatNairaFromKobo(customer.totalSpentKobo)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                        {customer.lastOrderAt ? new Date(customer.lastOrderAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/admin/customers/${customer.id}`} className="font-medium text-gray-900 underline underline-offset-2">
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

export default AdminCustomersPage