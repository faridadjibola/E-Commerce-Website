import { ChangeEvent, DragEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { ImagePlus, LoaderCircle, RotateCw } from 'lucide-react'
import { adminApi, AdminProductImage } from '../../lib/adminApi'
import { AdminErrorBanner } from './AdminUi'

const MAX_FILE_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

type Props = {
  productId: string
  productName: string
  images: AdminProductImage[]
  token?: string
  onRefresh: () => Promise<void>
}

type PendingUpload = {
  id: string
  file: File
  previewUrl: string
  progress: number
  status: 'signing' | 'uploading' | 'attaching' | 'error'
  publicId?: string
  uploadedUrl?: string
  error?: string
}

async function readJsonResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(typeof body.error === 'string' ? body.error : 'Image request failed.')
  }
  return body as T
}

export default function ProductImagesManager({
  productId,
  productName,
  images,
  token,
  onRefresh,
}: Props) {
  const [managedImages, setManagedImages] = useState(images)
  const [uploads, setUploads] = useState<PendingUpload[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setManagedImages(images)
  }, [images])

  function updatePending(id: string, patch: Partial<PendingUpload>) {
    setUploads((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function addFiles(fileList: FileList | File[]) {
    const accepted: PendingUpload[] = []
    const rejected: string[] = []

    Array.from(fileList).forEach((file, index) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        rejected.push(`${file.name}: choose a JPG, PNG, or WebP image.`)
        return
      }
      if (file.size > MAX_FILE_BYTES) {
        rejected.push(`${file.name}: the file is larger than 5 MB.`)
        return
      }
      if (file.size === 0) {
        rejected.push(`${file.name}: the file is empty.`)
        return
      }

      accepted.push({
        id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        status: 'signing',
      })
    })

    setErrors(rejected)
    if (!accepted.length) return

    setUploads((current) => [...current, ...accepted])
    accepted.forEach((item) => {
      void uploadAndAttach(item)
    })
  }

  async function uploadAndAttach(initialItem: PendingUpload) {
    let item = initialItem
    let stage = 'requesting upload authorization'
    try {
      if (!item.publicId) {
        updatePending(item.id, { status: 'signing', progress: 0, error: undefined })
        const signature = await adminApi.createProductImageUploadSignature(productId, token)
        stage = 'uploading to Cloudinary'
        const uploaded = await adminApi.uploadProductImageFile(signature, item.file, (progress) => {
          updatePending(item.id, { status: 'uploading', progress: Math.round(progress * 0.9) })
        })
        item = { ...item, publicId: uploaded.publicId, uploadedUrl: uploaded.url }
        updatePending(item.id, { publicId: item.publicId, uploadedUrl: item.uploadedUrl })
      }

      stage = 'attaching the image to the product'
      updatePending(item.id, { status: 'attaching', progress: 95 })
      const saved = await adminApi.addProductImage(
        productId,
        { publicId: item.publicId },
        token
      )
      const newImage: AdminProductImage = {
        ...saved,
        url: saved.url || item.uploadedUrl || '',
      }
      setManagedImages((current) =>
        [...current, newImage].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      )
      setUploads((current) => current.filter((uploadItem) => uploadItem.id !== item.id))
      URL.revokeObjectURL(item.previewUrl)
      try {
        await onRefresh()
      } catch (refreshError) {
        setErrors([
          refreshError instanceof Error
            ? refreshError.message
            : 'Image saved, but the list could not be refreshed.',
        ])
      }
    } catch (error) {
      updatePending(item.id, {
        status: 'error',
        error: `${stage}: ${error instanceof Error ? error.message : 'image upload failed.'}`,
      })
    }
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files)
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDraggingFiles(false)
    addFiles(event.dataTransfer.files)
  }

  function handleDropZoneKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      fileInputRef.current?.click()
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Product Images</h2>
      </div>

      {errors.map((message, index) => (
        <AdminErrorBanner key={`${index}-${message}`} message={message} />
      ))}

      <div
        role="button"
        tabIndex={0}
        aria-label="Choose or drop product images"
        onClick={(event) => {
          if (event.target !== fileInputRef.current) fileInputRef.current?.click()
        }}
        onKeyDown={handleDropZoneKeyDown}
        onDragEnter={(event) => {
          event.preventDefault()
          setIsDraggingFiles(true)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setIsDraggingFiles(false)
          }
        }}
        onDrop={handleDrop}
        className={`cursor-pointer rounded-xl border-2 border-dashed px-4 py-8 text-center outline-none transition focus:ring-2 focus:ring-black ${
          isDraggingFiles
            ? 'border-black bg-gray-100'
            : 'border-gray-300 bg-gray-50 hover:border-gray-500 hover:bg-white'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={handleFileInput}
          aria-label="Select product image files"
        />
        <ImagePlus className="mx-auto mb-2 h-6 w-6 text-gray-500" aria-hidden="true" />
        <p className="text-sm font-semibold text-gray-800">
          {managedImages.length || uploads.length
            ? 'Drag images here or click to upload'
            : 'No product images yet. Drag images here or click to upload'}
        </p>
        <p className="mt-1 text-xs text-gray-500">JPG, PNG, or WebP · up to 5 MB each</p>
        <p className="sr-only" aria-live="polite">
          {isDraggingFiles ? 'Drop images to upload.' : ''}
        </p>
      </div>

      {uploads.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {uploads.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.previewUrl} alt="" className="h-36 w-full bg-gray-50 object-cover" />
              <div className="space-y-2 p-3">
                <p className="truncate text-xs font-medium text-gray-800">{item.file.name}</p>
                {item.status === 'error' ? (
                  <div>
                    <p role="alert" className="text-xs text-red-600">{item.error}</p>
                    <button
                      type="button"
                      onClick={() => void uploadAndAttach(item)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                ) : (
                  <div aria-live="polite">
                    <div className="mb-1 flex items-center justify-between text-xs text-gray-500">
                      <span>
                        {item.status === 'signing'
                          ? 'Preparing upload'
                          : item.status === 'uploading'
                            ? 'Uploading'
                            : 'Saving image'}
                      </span>
                      <span>{item.progress}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Uploading ${item.file.name}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.progress}
                      className="h-1.5 overflow-hidden rounded-full bg-gray-200"
                    >
                      <div
                        className="h-full bg-black transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <LoaderCircle className="mt-2 h-4 w-4 animate-spin text-gray-500" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {managedImages.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {managedImages.map((image, index) => (
            <div key={image.id} className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.alt || `${productName} image ${index + 1}`}
                className="h-32 w-full bg-white object-cover"
              />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
