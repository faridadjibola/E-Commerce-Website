import { FormEvent, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { adminApi, AdminProductImage, extractFieldErrors } from '../../lib/adminApi'
import { AdminErrorBanner } from './AdminUi'

type Props = {
  productId: string
  images: AdminProductImage[]
  token?: string
  onRefresh: () => Promise<void>
}

export default function ProductImagesManager({ productId, images, token, onRefresh }: Props) {
  const [url, setUrl] = useState('')
  const [storageKey, setStorageKey] = useState('')
  const [alt, setAlt] = useState('')
  const [colour, setColour] = useState('')
  const [position, setPosition] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function handleFileUpload(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)
    setError('')
    try {
      const file = files[0]
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Could not read selected file.'))
        reader.readAsDataURL(file)
      })
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: `${Date.now()}-${file.name}`, data: dataUrl }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Image upload failed.')
      setUrl(json.url)
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} You can also paste an image URL or R2 storageKey directly.`
          : 'Upload failed.'
      )
    } finally {
      setUploading(false)
    }
  }

  async function handleAddImage(event: FormEvent) {
    event.preventDefault()
    if (!url.trim() && !storageKey.trim()) {
      setError('Provide either an image URL or a storage key.')
      return
    }
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      await adminApi.addProductImage(
        productId,
        {
          ...(url.trim() ? { url: url.trim() } : {}),
          ...(storageKey.trim() ? { storageKey: storageKey.trim() } : {}),
          ...(alt.trim() ? { alt: alt.trim() } : {}),
          ...(colour.trim() ? { colour: colour.trim() } : {}),
          ...(position.trim() !== '' ? { position: Number(position) } : {}),
        },
        token
      )
      setUrl('')
      setStorageKey('')
      setAlt('')
      setColour('')
      setPosition('')
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach image.')
      setFieldErrors(extractFieldErrors(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveImage(imageId: string) {
    if (!window.confirm('Remove this image from the product?')) return
    setError('')
    try {
      await adminApi.deleteProductImage(imageId, token)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove image.')
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Product Images</h2>
        <p className="text-xs text-gray-500">
          Upload to storage first or paste a CDN URL / R2 storage key, then attach it with optional alt text and colour tag.
        </p>
      </div>

      <AdminErrorBanner message={error} />

      {images.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {images.map((img) => (
            <div key={img.id} className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.alt || 'Product image'}
                className="h-40 w-full bg-white object-cover"
              />
              <div className="space-y-1 p-3 text-xs">
                <div className="truncate font-medium text-gray-900">{img.alt || 'No alt text'}</div>
                <div className="flex items-center justify-between text-gray-500">
                  <span>{img.colour ? `Colour: ${img.colour}` : 'All colours'}</span>
                  <span>Pos {img.position ?? 0}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveImage(img.id)}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
          No images attached yet.
        </div>
      )}

      <form onSubmit={handleAddImage} className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-gray-900">Add image</span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            {uploading ? 'Uploading...' : 'Upload file to Blob'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => handleFileUpload(e.target.files)}
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-gray-700">Image URL</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://cdn.example.com/belt-1.jpg"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            />
            {fieldErrors.url && <p className="mt-1 text-xs text-red-600">{fieldErrors.url}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Or Storage Key</label>
            <input
              value={storageKey}
              onChange={(e) => setStorageKey(e.target.value)}
              placeholder="products/belt-1.jpg"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Alt text</label>
            <input
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder="Front view"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Colour tag / Pos</label>
            <div className="flex gap-2">
              <input
                value={colour}
                onChange={(e) => setColour(e.target.value)}
                placeholder="Black"
                className="w-2/3 rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="0"
                className="w-1/3 rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
          >
            {saving ? 'Attaching...' : 'Attach image'}
          </button>
        </div>
      </form>
    </section>
  )
}
