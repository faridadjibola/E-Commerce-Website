import { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useSession } from 'next-auth/react'
import { FormEvent, useEffect, useState } from 'react'
import AdminLayout from '../../../components/admin/AdminLayout'
import { AdminErrorBanner } from '../../../components/admin/AdminUi'
import { AdminCategory, adminApi, extractFieldErrors } from '../../../lib/adminApi'
import { slugify } from '../../../lib/products'

const CreateProductPage: NextPage = () => {
  const router = useRouter()
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined

  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [slugTouched, setSlugTouched] = useState(false)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft')
  const [featured, setFeatured] = useState(false)
  const [rating, setRating] = useState('4.5')
  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [categoriesError, setCategoriesError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!backendToken) return
    let cancelled = false
    adminApi
      .getCategories(backendToken)
      .then((result) => {
        if (!cancelled) setCategories(result)
      })
      .catch((err) => {
        if (!cancelled) {
          setCategoriesError(err instanceof Error ? err.message : 'Unable to load categories.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [backendToken])

  function toggleCategory(id: string) {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!backendToken) return
    const ratingScore = Number(rating)
    if (!Number.isFinite(ratingScore) || ratingScore < 0 || ratingScore > 5) {
      setError('Rating must be between 0 and 5.')
      return
    }
    setLoading(true)
    setError('')
    setFieldErrors({})

    try {
      const created = await adminApi.createProduct(
        {
          name: name.trim(),
          slug: slug.trim() || slugify(name),
          ...(description.trim() ? { description: description.trim() } : {}),
          status,
          featured,
          rating: ratingScore,
          ...(metaTitle.trim() ? { metaTitle: metaTitle.trim() } : {}),
          ...(metaDescription.trim() ? { metaDescription: metaDescription.trim() } : {}),
        },
        backendToken
      )
      if (selectedCategoryIds.length > 0) {
        await adminApi.setProductCategories(created.id, selectedCategoryIds, backendToken)
      }
      router.push(`/admin/products/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create product.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AdminLayout
      title="Create product"
      subtitle="Catalogue"
      actions={
        <Link
          href="/admin/products"
          className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Back to products
        </Link>
      }
    >
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <AdminErrorBanner message={error} />
        <AdminErrorBanner message={categoriesError} />

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="create-name" className="mb-1.5 block text-sm font-medium text-gray-700">
              Product name *
            </label>
            <input
              id="create-name"
              required
              value={name}
              onChange={(e) => {
                const nextName = e.target.value
                setName(nextName)
                if (!slugTouched) setSlug(slugify(nextName))
              }}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
              placeholder="Black Leather Belt"
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="create-slug" className="mb-1.5 block text-sm font-medium text-gray-700">
              Slug *
            </label>
            <input
              id="create-slug"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(e.target.value)
              }}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-mono outline-none focus:border-gray-400 focus:bg-white"
              placeholder="black-leather-belt"
            />
            {fieldErrors.slug && <p className="mt-1 text-xs text-red-600">{fieldErrors.slug}</p>}
          </div>

          <div>
            <label htmlFor="create-status" className="mb-1.5 block text-sm font-medium text-gray-700">
              Status
            </label>
            <select
              id="create-status"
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
              <div className="text-sm font-medium text-gray-700">Featured product</div>
              <div className="text-xs text-gray-500">Highlight on storefront</div>
            </div>
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-4 w-4"
            />
          </label>

          <div>
            <label htmlFor="create-rating" className="mb-1.5 block text-sm font-medium text-gray-700">
              Product rating (0-5)
            </label>
            <input
              id="create-rating"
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
          <label htmlFor="create-desc" className="mb-1.5 block text-sm font-medium text-gray-700">
            Description
          </label>
          <textarea
            id="create-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
          />
          {fieldErrors.description && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>
          )}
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

        <div className="grid gap-5 border-t border-gray-100 pt-5 md:grid-cols-2">
          <div>
            <label htmlFor="create-meta-title" className="mb-1.5 block text-sm font-medium text-gray-700">
              SEO title
            </label>
            <input
              id="create-meta-title"
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="create-meta-desc" className="mb-1.5 block text-sm font-medium text-gray-700">
              SEO description
            </label>
            <input
              id="create-meta-desc"
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
          <Link
            href="/admin/products"
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
          >
            {loading ? 'Creating...' : 'Create & add variants'}
          </button>
        </div>
      </form>
    </AdminLayout>
  )
}

export default CreateProductPage
