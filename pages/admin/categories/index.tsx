import { NextPage } from 'next'
import { useSession } from 'next-auth/react'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import AdminLayout from '../../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState } from '../../../components/admin/AdminUi'
import { AdminCategory, adminApi, extractFieldErrors } from '../../../lib/adminApi'
import { slugify } from '../../../lib/products'

type CategoryFormState = {
  id: string | null
  name: string
  slug: string
  description: string
  parentId: string
  position: string
}

const emptyForm: CategoryFormState = {
  id: null,
  name: '',
  slug: '',
  description: '',
  parentId: '',
  position: '0',
}

const AdminCategoriesPage: NextPage = () => {
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined

  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [form, setForm] = useState<CategoryFormState>(emptyForm)
  const [slugTouched, setSlugTouched] = useState(false)

  const loadCategories = useCallback(async () => {
    if (!backendToken) return
    setLoading(true)
    setError('')
    try {
      const list = await adminApi.getCategories(backendToken)
      setCategories(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.')
    } finally {
      setLoading(false)
    }
  }, [backendToken])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  function startEdit(category: AdminCategory) {
    setError('')
    setFieldErrors({})
    setSlugTouched(true)
    setForm({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description || '',
      parentId: category.parentId || '',
      position: String(category.position ?? 0),
    })
  }

  function resetForm() {
    setForm(emptyForm)
    setSlugTouched(false)
    setFieldErrors({})
    setError('')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!backendToken) return
    setSaving(true)
    setError('')
    setFieldErrors({})

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || slugify(form.name),
      ...(form.description.trim() ? { description: form.description.trim() } : { description: form.id ? null : undefined }),
      parentId: form.parentId || null,
      position: Number(form.position || 0),
    }

    try {
      if (form.id) {
        await adminApi.updateCategory(form.id, payload, backendToken)
      } else {
        await adminApi.createCategory(
          {
            slug: payload.slug,
            name: payload.name,
            ...(form.description.trim() ? { description: form.description.trim() } : {}),
            ...(form.parentId ? { parentId: form.parentId } : {}),
            position: payload.position,
          },
          backendToken
        )
      }
      resetForm()
      await loadCategories()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(category: AdminCategory) {
    if (!backendToken) return
    if (!window.confirm(`Delete category "${category.name}"?`)) return
    setError('')
    try {
      await adminApi.deleteCategory(category.id, backendToken)
      if (form.id === category.id) resetForm()
      await loadCategories()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete category.')
    }
  }

  return (
    <AdminLayout title="Categories" subtitle="Catalogue">
      <AdminErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr]">
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          {loading ? (
            <AdminLoadingState label="Loading categories..." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
                <thead className="bg-gray-50 text-xs uppercase tracking-[0.12em] text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Slug</th>
                    <th className="px-4 py-3 font-medium">Products</th>
                    <th className="px-4 py-3 font-medium">Position</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {categories.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-gray-500">
                        No categories yet. Create one using the form.
                      </td>
                    </tr>
                  ) : (
                    categories.map((category) => {
                      const parent = categories.find((c) => c.id === category.parentId)
                      return (
                        <tr key={category.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">{category.name}</div>
                            {parent && (
                              <div className="text-xs text-gray-500">Parent: {parent.name}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">{category.slug}</td>
                          <td className="px-4 py-3">{category.productCount ?? 0}</td>
                          <td className="px-4 py-3">{category.position ?? 0}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEdit(category)}
                                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(category)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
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
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="self-start space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              {form.id ? 'Edit category' : 'New category'}
            </h2>
            {form.id && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-gray-600 underline hover:text-gray-900"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div>
            <label htmlFor="cat-name" className="mb-1.5 block text-sm font-medium text-gray-700">
              Name
            </label>
            <input
              id="cat-name"
              required
              value={form.name}
              onChange={(e) => {
                const name = e.target.value
                setForm((prev) => ({
                  ...prev,
                  name,
                  slug: slugTouched ? prev.slug : slugify(name),
                }))
              }}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
              placeholder="e.g. Belts"
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="cat-slug" className="mb-1.5 block text-sm font-medium text-gray-700">
              Slug
            </label>
            <input
              id="cat-slug"
              required
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true)
                setForm((prev) => ({ ...prev, slug: e.target.value }))
              }}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
              placeholder="belts"
            />
            {fieldErrors.slug && <p className="mt-1 text-xs text-red-600">{fieldErrors.slug}</p>}
          </div>

          <div>
            <label htmlFor="cat-parent" className="mb-1.5 block text-sm font-medium text-gray-700">
              Parent category (optional)
            </label>
            <select
              id="cat-parent"
              value={form.parentId}
              onChange={(e) => setForm((prev) => ({ ...prev, parentId: e.target.value }))}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
            >
              <option value="">None (top-level)</option>
              {categories
                .filter((c) => c.id !== form.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            {fieldErrors.parentId && <p className="mt-1 text-xs text-red-600">{fieldErrors.parentId}</p>}
          </div>

          <div>
            <label htmlFor="cat-position" className="mb-1.5 block text-sm font-medium text-gray-700">
              Position
            </label>
            <input
              id="cat-position"
              type="number"
              min="0"
              value={form.position}
              onChange={(e) => setForm((prev) => ({ ...prev, position: e.target.value }))}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="cat-desc" className="mb-1.5 block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              id="cat-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none focus:border-gray-400 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving...' : form.id ? 'Update category' : 'Create category'}
          </button>
        </form>
      </div>
    </AdminLayout>
  )
}

export default AdminCategoriesPage
