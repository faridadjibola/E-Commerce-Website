import { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useSession } from 'next-auth/react'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import AdminLayout from '../../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState } from '../../../components/admin/AdminUi'
import ProductImagesManager from '../../../components/admin/ProductImagesManager'
import ProductVariantsManager from '../../../components/admin/ProductVariantsManager'
import {
  AdminCategory,
  adminApi,
  AdminProductDetail,
  extractFieldErrors,
} from '../../../lib/adminApi'

const EditProductPage: NextPage = () => {
  const router = useRouter()
  const { id } = router.query
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined

  const [product, setProduct] = useState<AdminProductDetail | null>(null)
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [initialCategoryIds, setInitialCategoryIds] = useState<string[]>([])

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft')
  const [featured, setFeatured] = useState(false)
  const [rating, setRating] = useState('4.5')
  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const loadData = useCallback(async () => {
    if (!backendToken || !id || typeof id !== 'string') return
    setLoading(true)
    setError('')
    try {
      const [prod, cats] = await Promise.all([
        adminApi.getProduct(id, backendToken),
        adminApi.getCategories(backendToken),
      ])
      setProduct(prod)
      setCategories(cats)
      setName(prod.name || '')
      setSlug(prod.slug || '')
      setDescription(prod.description || '')
      setStatus(prod.status || 'draft')
      setFeatured(Boolean(prod.featured))
      setRating(String(prod.rating ?? 4.5))
      setMetaTitle(prod.metaTitle || '')
      setMetaDescription(prod.metaDescription || '')
      const catIds = (prod.categories || []).map((c) => c.id)
      setSelectedCategoryIds(catIds)
      setInitialCategoryIds(catIds)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load product.')
    } finally {
      setLoading(false)
    }
  }, [backendToken, id])

  useEffect(() => {
    loadData()
  }, [loadData])

  function toggleCategory(catId: string) {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((item) => item !== catId) : [...prev, catId]
    )
  }

  async function handleSaveDetails(event: FormEvent) {
    event.preventDefault()
    if (!backendToken || !product) return
    const ratingScore = Number(rating)
    if (!Number.isFinite(ratingScore) || ratingScore < 0 || ratingScore > 5) {
      setError('Rating must be between 0 and 5.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    setFieldErrors({})

    // Send only changed fields; null clears optional nullable fields
    const patch: Record<string, any> = {}
    if (name.trim() !== product.name) patch.name = name.trim()
    if (slug.trim() !== product.slug) patch.slug = slug.trim()

    const nextDesc = description.trim() || null
    if (nextDesc !== (product.description || null)) patch.description = nextDesc

    if (status !== product.status) patch.status = status
    if (featured !== Boolean(product.featured)) patch.featured = featured
    if (ratingScore !== Number(product.rating ?? 4.5)) patch.rating = ratingScore

    const nextMetaTitle = metaTitle.trim() || null
    if (nextMetaTitle !== (product.metaTitle || null)) patch.metaTitle = nextMetaTitle

    const nextMetaDesc = metaDescription.trim() || null
    if (nextMetaDesc !== (product.metaDescription || null)) patch.metaDescription = nextMetaDesc

    const categoriesChanged =
      selectedCategoryIds.length !== initialCategoryIds.length ||
      selectedCategoryIds.some((cid) => !initialCategoryIds.includes(cid))

    try {
      if (Object.keys(patch).length > 0) {
        await adminApi.updateProduct(product.id, patch, backendToken)
      }
      if (categoriesChanged) {
        await adminApi.setProductCategories(product.id, selectedCategoryIds, backendToken)
      }
      setNotice('Product details saved.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!backendToken || !product) return
    if (!window.confirm(`Soft-delete "${product.name}"?`)) return
    setError('')
    try {
      await adminApi.deleteProduct(product.id, backendToken)
      router.push('/admin/products')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete product.')
    }
  }

  return (
    <AdminLayout
      title={product ? product.name : 'Edit product'}
      subtitle="Product Editor"
      actions={
        <Link
          href="/admin/products"
          className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Back to products
        </Link>
      }
    >
      {loading ? (
        <AdminLoadingState label="Loading product editor..." />
      ) : !product ? (
        <AdminErrorBanner message={error || 'Product not found.'} />
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveDetails}
            className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-gray-900">Product details</h2>
              {product.publishedAt && (
                <span className="text-xs text-gray-500">
                  Published {new Date(product.publishedAt).toLocaleString()}
                </span>
              )}
            </div>

            <AdminErrorBanner message={error} />
            {notice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {notice}
              </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
                />
                {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Slug</label>
                <input
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 font-mono text-sm outline-none focus:border-gray-400 focus:bg-white"
                />
                {fieldErrors.slug && <p className="mt-1 text-xs text-red-600">{fieldErrors.slug}</p>}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-gray-700">Featured</div>
                  <div className="text-xs text-gray-500">Show in featured storefront sections</div>
                </div>
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4"
                />
              </label>

              <div>
                <label htmlFor="edit-rating" className="mb-1.5 block text-sm font-medium text-gray-700">
                  Product rating (0-5)
                </label>
                <input
                  id="edit-rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  required
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Description</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
              />
            </div>

            {categories.length > 0 && (
              <div>
                <div className="mb-2 text-sm font-medium text-gray-700">Categories</div>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const checked = selectedCategoryIds.includes(cat.id)
                    return (
                      <label
                        key={cat.id}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          checked
                            ? 'border-black bg-black text-white'
                            : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat.id)}
                          className="sr-only"
                        />
                        {cat.name}
                      </label>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-5 border-t border-gray-100 pt-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">SEO title</label>
                <input
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">SEO description</label>
                <input
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={handleDelete}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-500"
              >
                Delete product
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save details'}
              </button>
            </div>
          </form>

          <ProductVariantsManager
            productId={product.id}
            variants={product.variants || []}
            token={backendToken}
            onRefresh={loadData}
          />

          <ProductImagesManager
            productId={product.id}
            productName={product.name}
            images={product.images || []}
            token={backendToken}
            onRefresh={loadData}
          />
        </div>
      )}
    </AdminLayout>
  )
}

export default EditProductPage
