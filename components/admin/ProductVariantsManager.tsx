import { FormEvent, useState } from 'react'
import { Boxes, History, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  adminApi,
  AdminVariant,
  extractFieldErrors,
  formatNairaFromKobo,
  InventoryMovement,
  koboToNairaInput,
  nairaInputToKobo,
} from '../../lib/adminApi'
import { AdminErrorBanner } from './AdminUi'

type Props = {
  productId: string
  variants: AdminVariant[]
  token?: string
  onRefresh: () => Promise<void>
}

type VariantForm = {
  sku: string
  size: string
  colour: string
  priceNaira: string
  compareAtNaira: string
  weightGrams: string
  initialQuantity: string
  active: boolean
}

const emptyVariantForm: VariantForm = {
  sku: '',
  size: '',
  colour: '',
  priceNaira: '',
  compareAtNaira: '',
  weightGrams: '',
  initialQuantity: '0',
  active: true,
}

export default function ProductVariantsManager({ productId, variants, token, onRefresh }: Props) {
  const [showAdd, setShowAdd] = useState(false)
  const [addForm, setAddForm] = useState<VariantForm>(emptyVariantForm)
  const [editingVariant, setEditingVariant] = useState<AdminVariant | null>(null)
  const [editForm, setEditForm] = useState<VariantForm>(emptyVariantForm)

  const [inventoryVariant, setInventoryVariant] = useState<AdminVariant | null>(null)
  const [invQuantity, setInvQuantity] = useState('0')
  const [invThreshold, setInvThreshold] = useState('5')
  const [invBackorder, setInvBackorder] = useState(false)
  const [invReason, setInvReason] = useState<'restock' | 'adjustment' | 'damage' | 'return'>('restock')
  const [invNote, setInvNote] = useState('')

  const [drawerVariant, setDrawerVariant] = useState<AdminVariant | null>(null)
  const [movements, setMovements] = useState<InventoryMovement[]>([])
  const [loadingMovements, setLoadingMovements] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function getOnHand(v: AdminVariant) {
    return v.onHand ?? v.inventory?.onHand ?? v.inventory?.quantity ?? v.availableQty ?? 0
  }

  function getThreshold(v: AdminVariant) {
    return v.lowStockThreshold ?? v.inventory?.lowStockThreshold ?? 5
  }

  function getBackorder(v: AdminVariant) {
    return Boolean(v.allowBackorder ?? v.inventory?.allowBackorder)
  }

  async function handleAddVariant(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      await adminApi.createVariant(
        productId,
        {
          sku: addForm.sku.trim().toUpperCase(),
          ...(addForm.size.trim() ? { size: addForm.size.trim() } : {}),
          ...(addForm.colour.trim() ? { colour: addForm.colour.trim() } : {}),
          priceKobo: nairaInputToKobo(addForm.priceNaira),
          ...(addForm.compareAtNaira.trim()
            ? { compareAtPriceKobo: nairaInputToKobo(addForm.compareAtNaira) }
            : {}),
          ...(addForm.weightGrams.trim() ? { weightGrams: Number(addForm.weightGrams) } : {}),
          ...(addForm.initialQuantity.trim() !== ''
            ? { initialQuantity: Number(addForm.initialQuantity) }
            : {}),
        },
        token
      )
      setAddForm(emptyVariantForm)
      setShowAdd(false)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create variant.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setSaving(false)
    }
  }

  function startEditVariant(v: AdminVariant) {
    setError('')
    setFieldErrors({})
    setEditingVariant(v)
    setEditForm({
      sku: v.sku,
      size: v.size || '',
      colour: v.colour || '',
      priceNaira: koboToNairaInput(v.priceKobo),
      compareAtNaira: koboToNairaInput(v.compareAtPriceKobo),
      weightGrams: v.weightGrams != null ? String(v.weightGrams) : '',
      initialQuantity: '',
      active: v.active !== false,
    })
  }

  async function handleUpdateVariant(event: FormEvent) {
    event.preventDefault()
    if (!editingVariant) return
    setSaving(true)
    setError('')
    setFieldErrors({})

    const patch: Record<string, any> = {}
    const nextSku = editForm.sku.trim().toUpperCase()
    if (nextSku !== editingVariant.sku) patch.sku = nextSku
    const nextSize = editForm.size.trim() || null
    if (nextSize !== (editingVariant.size || null)) patch.size = nextSize
    const nextColour = editForm.colour.trim() || null
    if (nextColour !== (editingVariant.colour || null)) patch.colour = nextColour
    const nextPriceKobo = nairaInputToKobo(editForm.priceNaira)
    if (nextPriceKobo !== editingVariant.priceKobo) patch.priceKobo = nextPriceKobo
    const nextCompareKobo = editForm.compareAtNaira.trim()
      ? nairaInputToKobo(editForm.compareAtNaira)
      : null
    if (nextCompareKobo !== (editingVariant.compareAtPriceKobo ?? null)) {
      patch.compareAtPriceKobo = nextCompareKobo
    }
    const nextWeight = editForm.weightGrams.trim() ? Number(editForm.weightGrams) : null
    if (nextWeight !== (editingVariant.weightGrams ?? null)) patch.weightGrams = nextWeight
    if (editForm.active !== (editingVariant.active !== false)) patch.active = editForm.active

    try {
      if (Object.keys(patch).length > 0) {
        await adminApi.updateVariant(editingVariant.id, patch, token)
      }
      setEditingVariant(null)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update variant.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleActive(v: AdminVariant) {
    setError('')
    try {
      await adminApi.updateVariant(v.id, { active: v.active === false }, token)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update variant status.')
    }
  }

  async function handleDeleteVariant(v: AdminVariant) {
    if (!window.confirm(`Remove variant "${v.sku}"?`)) return
    setError('')
    try {
      await adminApi.deleteVariant(v.id, token)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete variant.')
    }
  }

  function openInventoryEditor(v: AdminVariant) {
    setError('')
    setFieldErrors({})
    setInventoryVariant(v)
    setInvQuantity(String(getOnHand(v)))
    setInvThreshold(String(getThreshold(v)))
    setInvBackorder(getBackorder(v))
    setInvReason('restock')
    setInvNote('')
  }

  async function handleSaveInventory(event: FormEvent) {
    event.preventDefault()
    if (!inventoryVariant) return
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      await adminApi.updateInventory(
        inventoryVariant.id,
        {
          quantity: Number(invQuantity),
          lowStockThreshold: Number(invThreshold),
          allowBackorder: invBackorder,
          reason: invReason,
          ...(invNote.trim() ? { note: invNote.trim() } : {}),
        },
        token
      )
      setInventoryVariant(null)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update inventory.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setSaving(false)
    }
  }

  async function openHistoryDrawer(v: AdminVariant) {
    setDrawerVariant(v)
    setMovements([])
    setLoadingMovements(true)
    try {
      const list = await adminApi.getInventoryMovements(v.id, token)
      setMovements(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory history.')
    } finally {
      setLoadingMovements(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Variants & Inventory</h2>
          <p className="text-xs text-gray-500">
            Manage SKUs, Naira pricing (converted to kobo), stock totals, and movement history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAdd((prev) => !prev)
            setError('')
            setFieldErrors({})
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-gray-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add variant
        </button>
      </div>

      <AdminErrorBanner message={error} />

      {showAdd && (
        <form
          onSubmit={handleAddVariant}
          className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
        >
          <div className="text-sm font-semibold text-gray-900">New variant</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">SKU *</label>
              <input
                required
                pattern="[A-Z0-9-]+"
                title="Use uppercase letters, numbers, and hyphens only."
                value={addForm.sku}
                onChange={(e) => setAddForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
                placeholder="BELT-BLK-M"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm uppercase"
              />
              {fieldErrors.sku && <p className="mt-1 text-xs text-red-600">{fieldErrors.sku}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Size</label>
              <input
                value={addForm.size}
                onChange={(e) => setAddForm((f) => ({ ...f, size: e.target.value }))}
                placeholder="M"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Colour</label>
              <input
                value={addForm.colour}
                onChange={(e) => setAddForm((f) => ({ ...f, colour: e.target.value }))}
                placeholder="Black"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Price (₦) *</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={addForm.priceNaira}
                onChange={(e) => setAddForm((f) => ({ ...f, priceNaira: e.target.value }))}
                placeholder="15000"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
              {fieldErrors.priceKobo && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.priceKobo}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Compare-at Price (₦)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={addForm.compareAtNaira}
                onChange={(e) => setAddForm((f) => ({ ...f, compareAtNaira: e.target.value }))}
                placeholder="18000"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Weight (g)</label>
              <input
                type="number"
                min="0"
                value={addForm.weightGrams}
                onChange={(e) => setAddForm((f) => ({ ...f, weightGrams: e.target.value }))}
                placeholder="350"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Initial Quantity</label>
              <input
                type="number"
                min="0"
                value={addForm.initialQuantity}
                onChange={(e) => setAddForm((f) => ({ ...f, initialQuantity: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-black px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Adding...' : 'Create variant'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-3 py-2.5 font-medium">SKU</th>
              <th className="px-3 py-2.5 font-medium">Size / Colour</th>
              <th className="px-3 py-2.5 font-medium">Price</th>
              <th className="px-3 py-2.5 font-medium">Stock</th>
              <th className="px-3 py-2.5 font-medium">Active</th>
              <th className="px-3 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {variants.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gray-500">
                  No variants yet. Add at least one variant with a SKU and price.
                </td>
              </tr>
            ) : (
              variants.map((v) => {
                const onHand = getOnHand(v)
                const threshold = getThreshold(v)
                const isLow = Number(onHand) <= Number(threshold)
                return (
                  <tr key={v.id}>
                    <td className="px-3 py-3 font-mono text-xs font-medium text-gray-900">{v.sku}</td>
                    <td className="px-3 py-3 text-xs text-gray-700">
                      {[v.size, v.colour].filter(Boolean).join(' / ') || 'Default'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-gray-900">{formatNairaFromKobo(v.priceKobo)}</div>
                      {v.compareAtPriceKobo ? (
                        <div className="text-xs text-gray-400 line-through">
                          {formatNairaFromKobo(v.compareAtPriceKobo)}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                          isLow ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {onHand} on hand
                      </span>
                      {getBackorder(v) && (
                        <span className="ml-1.5 text-[11px] text-gray-500">(backorder)</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(v)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          v.active !== false
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {v.active !== false ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditVariant(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openInventoryEditor(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          <Boxes className="h-3 w-3" aria-hidden="true" />
                          Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => openHistoryDrawer(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          <History className="h-3 w-3" aria-hidden="true" />
                          History
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVariant(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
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

      {editingVariant && (
        <form
          onSubmit={handleUpdateVariant}
          className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-900">
              Edit variant: {editingVariant.sku}
            </span>
            <button
              type="button"
              onClick={() => setEditingVariant(null)}
              className="text-xs text-gray-500 hover:text-gray-900"
            >
              Close
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">SKU</label>
              <input
                required
                pattern="[A-Z0-9-]+"
                title="Use uppercase letters, numbers, and hyphens only."
                value={editForm.sku}
                onChange={(e) => setEditForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm uppercase"
              />
              {fieldErrors.sku && <p className="mt-1 text-xs text-red-600">{fieldErrors.sku}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Size</label>
              <input
                value={editForm.size}
                onChange={(e) => setEditForm((f) => ({ ...f, size: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Colour</label>
              <input
                value={editForm.colour}
                onChange={(e) => setEditForm((f) => ({ ...f, colour: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Price (₦)</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={editForm.priceNaira}
                onChange={(e) => setEditForm((f) => ({ ...f, priceNaira: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Compare-at Price (₦)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={editForm.compareAtNaira}
                onChange={(e) => setEditForm((f) => ({ ...f, compareAtNaira: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Weight (g)</label>
              <input
                type="number"
                min="0"
                value={editForm.weightGrams}
                onChange={(e) => setEditForm((f) => ({ ...f, weightGrams: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
            <input
              type="checkbox"
              checked={editForm.active}
              onChange={(e) => setEditForm((f) => ({ ...f, active: e.target.checked }))}
            />
            Variant is active
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingVariant(null)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-black px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save variant'}
            </button>
          </div>
        </form>
      )}

      {inventoryVariant && (
        <form
          onSubmit={handleSaveInventory}
          className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-gray-900">
                Inventory: {inventoryVariant.sku}
              </span>
              <p className="text-xs text-gray-500">
                Quantity sets the new absolute on-hand total (not a +/- delta).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInventoryVariant(null)}
              className="text-xs text-gray-500 hover:text-gray-900"
            >
              Close
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">New On-Hand Total *</label>
              <input
                required
                type="number"
                min="0"
                value={invQuantity}
                onChange={(e) => setInvQuantity(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
              {fieldErrors.quantity && <p className="mt-1 text-xs text-red-600">{fieldErrors.quantity}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Low-Stock Threshold</label>
              <input
                type="number"
                min="0"
                value={invThreshold}
                onChange={(e) => setInvThreshold(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
              {fieldErrors.lowStockThreshold && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.lowStockThreshold}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Reason</label>
              <select
                value={invReason}
                onChange={(e) => setInvReason(e.target.value as any)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                <option value="restock">Restock</option>
                <option value="adjustment">Adjustment</option>
                <option value="damage">Damage</option>
                <option value="return">Return</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Note (optional)</label>
              <input
                value={invNote}
                onChange={(e) => setInvNote(e.target.value)}
                placeholder="Supplier batch #204"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
            <input
              type="checkbox"
              checked={invBackorder}
              onChange={(e) => setInvBackorder(e.target.checked)}
            />
            Allow backorder when out of stock
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInventoryVariant(null)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-black px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Updating...' : 'Update inventory'}
            </button>
          </div>
        </form>
      )}

      {drawerVariant && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Stock Movements</h3>
                <p className="text-xs font-mono text-gray-500">{drawerVariant.sku}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerVariant(null)}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                aria-label="Close history drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {loadingMovements ? (
                <p className="text-sm text-gray-500">Loading history...</p>
              ) : movements.length === 0 ? (
                <p className="text-sm text-gray-500">No stock movements recorded yet.</p>
              ) : (
                movements.map((m) => {
                  const delta = m.delta ?? m.change ?? m.quantityChange ?? 0
                  const sign = delta > 0 ? `+${delta}` : String(delta)
                  return (
                    <div key={m.id} className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-semibold ${
                            delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-red-700' : 'text-gray-700'
                          }`}
                        >
                          {sign}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium capitalize text-gray-700">
                          {m.reason}
                        </span>
                      </div>
                      {m.note && <p className="mt-1 text-xs text-gray-700">{m.note}</p>}
                      <p className="mt-1 text-[11px] text-gray-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </p>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
