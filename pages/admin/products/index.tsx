import { NextPage } from 'next'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import AdminLayout from '../../../components/admin/AdminLayout'
import {
  AdminErrorBanner,
  AdminLoadingState,
  AdminPagination,
  AdminStatusBadge,
} from '../../../components/admin/AdminUi'
import { adminApi, AdminProductSummary, PaginationMeta } from '../../../lib/adminApi'

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
]

const AdminProductsPage: NextPage = () => {
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined

  const [products, setProducts] = useState<AdminProductSummary[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0 })
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadProducts = useCallback(async () => {
    if (!backendToken) return
    setLoading(true)
    setError('')
    try {
      const res = await adminApi.getProducts(
        { status: statusFilter || undefined, page, limit: 20 },
        backendToken
      )
      setProducts(res.data)
      setPagination(res.pagination)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.')
    } finally {
      setLoading(false)
    }
  }, [backendToken, statusFilter, page])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return products
    return products.filter((product) =>
      [product.name, product.slug, product.description || ''].join(' ').toLowerCase().includes(query)
    )
  }, [products, search])

  async function handleDelete(product: AdminProductSummary) {
    if (!backendToken) return
    const confirmed = window.confirm(
      `Soft-delete "${product.name}"? It will be hidden from the storefront.`
    )
    if (!confirmed) return
    setError('')
    try {
      await adminApi.deleteProduct(product.id, backendToken)
      await loadProducts()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete product.')
    }
  }

  return (
    <AdminLayout
      title="Products"
      subtitle="Catalogue"
      actions={
        <Link
          href="/admin/products/create"
          className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-gray-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create product
        </Link>
      }
    >
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value)
                setPage(1)
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.value
                  ? 'bg-black text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by name or slug..."
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-400 focus:bg-white sm:w-72"
        />
      </div>

      <AdminErrorBanner message={error} />

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <AdminLoadingState label="Loading products..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
                <thead className="bg-gray-50 text-xs uppercase tracking-[0.12em] text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Featured</th>
                    <th className="px-4 py-3 font-medium">Variants</th>
                    <th className="px-4 py-3 font-medium">Total Stock</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                        No products found.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((product) => {
                      const stock = Number(product.totalStock ?? 0)
                      return (
                        <tr key={product.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">{product.name}</div>
                            <div className="text-xs font-mono text-gray-500">{product.slug}</div>
                          </td>
                          <td className="px-4 py-3">
                            <AdminStatusBadge status={product.status} />
                          </td>
                          <td className="px-4 py-3">
                            {product.featured ? (
                              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                                Featured
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">No</span>
                            )}
                          </td>
                          <td className="px-4 py-3">{product.variantCount ?? 0}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                stock <= 5 ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {stock}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                href={`/admin/products/${product.id}`}
                                className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDelete(product)}
                                className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
            <AdminPagination pagination={pagination} onPageChange={(next) => setPage(next)} />
          </>
        )}
      </div>
    </AdminLayout>
  )
}

export default AdminProductsPage
