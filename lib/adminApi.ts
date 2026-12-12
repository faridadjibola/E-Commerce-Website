import { getSession } from 'next-auth/react'
import { ApiError } from './api'

const BASE = (process.env.NEXT_PUBLIC_API_BASE || 'https://tochiwears-backend.onrender.com').replace(/\/+$/, '')

export type PaginationMeta = {
  page: number
  limit: number
  total: number
}

export type PaginatedResult<T> = {
  data: T[]
  pagination: PaginationMeta
}

export type AdminStats = {
  totalProducts: number
  totalVariants: number
  totalStock: number
  lowStockCount: number
  totalOrders: number
  pendingOrders: number
  ordersToFulfil: number
  revenueKobo: number
  totalCustomers: number
}

export type LowStockItem = {
  variantId: string
  productId: string
  productName?: string
  productSlug?: string
  sku: string
  size?: string | null
  colour?: string | null
  onHand?: number
  availableQty?: number
  lowStockThreshold?: number
  allowBackorder?: boolean
}

export type AdminCategory = {
  id: string
  slug: string
  name: string
  description?: string | null
  parentId?: string | null
  position?: number
  productCount?: number
}

export type AdminDeliveryFeeState = {
  state: string
  feeKobo: number
}

export type AdminDeliveryZone = {
  id: string
  name?: string
  label?: string
  feeKobo: number
}

export type AdminDeliveryFees = {
  states: AdminDeliveryFeeState[]
  zones: AdminDeliveryZone[]
}

export type AdminProductSummary = {
  id: string
  slug: string
  name: string
  description?: string | null
  status: 'draft' | 'published' | 'archived'
  featured: boolean
  rating?: number
  publishedAt?: string | null
  metaTitle?: string | null
  metaDescription?: string | null
  variantCount?: number
  totalStock?: number
  images?: AdminProductImage[]
}

export type AdminProductImage = {
  id: string
  url: string
  alt?: string | null
  colour?: string | null
  position?: number
}

export type AdminProductImageUploadSignature = {
  uploadUrl: string
  fields: Record<string, string>
  expiresAt: string
  maxFileBytes: number
}

export type CloudinaryImageUpload = {
  publicId: string
  url?: string
}

export type AdminVariant = {
  id: string
  sku: string
  size?: string | null
  colour?: string | null
  priceKobo: number
  compareAtPriceKobo?: number | null
  weightGrams?: number | null
  position?: number
  active?: boolean
  onHand?: number
  availableQty?: number
  lowStockThreshold?: number
  allowBackorder?: boolean
  inventory?: {
    quantity?: number
    onHand?: number
    availableQty?: number
    lowStockThreshold?: number
    allowBackorder?: boolean
  }
}

export type AdminProductDetail = AdminProductSummary & {
  categories?: AdminCategory[]
  variants?: AdminVariant[]
  images?: AdminProductImage[]
}

export type InventoryMovement = {
  id: string
  delta?: number
  change?: number
  quantityChange?: number
  quantityAfter?: number
  reason: string
  note?: string | null
  createdAt: string
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['processing', 'shipped', 'cancelled', 'refunded'],
  processing: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
}

export type AdminOrderItem = {
  id: string
  variantId?: string
  sku?: string
  productName: string
  variantDescription?: string | null
  quantity: number
  priceKoboPerUnit: number
  totalKobo: number
}

export type AdminOrder = {
  id: string
  orderNumber?: string
  status: OrderStatus
  customerId?: string
  customerEmail?: string
  customerPhone?: string
  customerFirstName?: string
  customerLastName?: string
  deliveryAddress?: string
  deliveryCity?: string
  deliveryState?: string
  deliveryPostalCode?: string | null
  subtotalKobo: number
  deliveryFeeKobo: number
  discountKobo: number
  couponCode?: string | null
  totalKobo: number
  paidAt?: string | null
  trackingNumber?: string | null
  shippedAt?: string | null
  deliveredAt?: string | null
  customerNotes?: string | null
  adminNotes?: string | null
  createdAt: string
  items?: AdminOrderItem[]
}

export type AdminCustomer = {
  id: string
  email: string
  name?: string | null
  firstName?: string | null
  lastName?: string | null
  phone?: string | null
  emailVerified?: boolean
  createdAt: string
  orderCount?: number
  totalSpentKobo?: number
  lastOrderAt?: string | null
  orders?: AdminOrder[]
}

export type AuthMeUser = {
  userId: string
  email: string
  firstName?: string | null
  lastName?: string | null
  phone?: string | null
  role: string
  emailVerified?: boolean
}

export function formatNairaFromKobo(kobo?: number | null): string {
  const naira = Number(kobo || 0) / 100
  return `₦${naira.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

export function koboToNairaInput(kobo?: number | null): string {
  if (kobo === null || kobo === undefined) return ''
  return String(Number(kobo) / 100)
}

export function nairaInputToKobo(value: string | number): number {
  return Math.round(Number(value || 0) * 100)
}

export function extractFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.details) return {}
  const result: Record<string, string> = {}
  for (const [key, val] of Object.entries(error.details)) {
    if (Array.isArray(val) && val.length > 0) {
      result[key] = String(val[0])
    } else if (typeof val === 'string') {
      result[key] = val
    }
  }
  return result
}

async function resolveToken(explicitToken?: string): Promise<string | undefined> {
  if (explicitToken) return explicitToken
  if (typeof window === 'undefined') return undefined
  const session = await getSession().catch(() => null)
  return (session as any)?.backendToken || undefined
}

async function adminFetch<T>(
  path: string,
  opts: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers: customHeaders, ...rest } = opts
  const authToken = await resolveToken(token)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(customHeaders as Record<string, string> | undefined),
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`
  }

  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers,
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    if (res.status === 401 && typeof window !== 'undefined') {
      const callbackUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
      window.location.replace(`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}&sessionExpired=1`)
    } else if (res.status === 403 && typeof window !== 'undefined') {
      window.location.replace('/403')
    }
    const message =
      (typeof body?.error === 'string' && body.error) ||
      body?.error?.message ||
      body?.message ||
      res.statusText ||
      'Request failed'
    const details = body?.details && typeof body.details === 'object' ? body.details : undefined
    throw new ApiError(message, res.status, details)
  }

  if (res.status === 204) return undefined as T
  return res.json()
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') search.set(k, String(v))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

function uploadToSignedCloudinary(
  signature: AdminProductImageUploadSignature,
  file: File,
  onProgress?: (percentage: number) => void
): Promise<CloudinaryImageUpload> {
  const form = new FormData()
  Object.entries(signature.fields).forEach(([key, value]) => form.append(key, value))
  form.append('file', file)

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', signature.uploadUrl)
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    })
    request.addEventListener('error', () =>
      reject(new Error('Network or CORS error while uploading directly to Cloudinary.'))
    )
    request.addEventListener('abort', () => reject(new Error('Cloud image upload was cancelled.')))
    request.addEventListener('load', () => {
      let result: {
        public_id?: string
        secure_url?: string
        url?: string
        error?: { message?: string }
      } = {}
      try {
        result = JSON.parse(request.responseText)
      } catch {
        if (request.status >= 200 && request.status < 300) {
          reject(new Error('Cloud image upload returned an invalid response.'))
          return
        }
      }

      if (request.status < 200 || request.status >= 300) {
        reject(
          new Error(
            result.error?.message
              ? `Cloudinary upload failed (HTTP ${request.status}): ${result.error.message}`
              : `Cloudinary upload failed (HTTP ${request.status}).`
          )
        )
        return
      }
      if (!result.public_id) {
        reject(new Error('Cloud image upload did not return a public ID.'))
        return
      }
      resolve({ publicId: result.public_id, url: result.secure_url || result.url })
    })
    request.send(form)
  })
}

export const adminApi = {
  async getMe(token?: string): Promise<AuthMeUser> {
    const res = await adminFetch<{ data: AuthMeUser }>('/auth/me', { token })
    return res.data
  },

  async getStats(token?: string): Promise<AdminStats> {
    const res = await adminFetch<{ data: AdminStats }>('/admin/stats', { token })
    return res.data
  },

  async getLowStockInventory(token?: string): Promise<LowStockItem[]> {
    const res = await adminFetch<{ data: LowStockItem[] }>('/admin/inventory/low-stock', { token })
    return Array.isArray(res.data) ? res.data : []
  },

  async getProducts(
    params: { status?: string; page?: number; limit?: number } = {},
    token?: string
  ): Promise<PaginatedResult<AdminProductSummary>> {
    const qs = buildQuery({ status: params.status, page: params.page, limit: params.limit })
    const res = await adminFetch<{ data: AdminProductSummary[]; pagination?: PaginationMeta }>(
      `/admin/products${qs}`,
      { token }
    )
    const data = Array.isArray(res.data) ? res.data : []
    return {
      data,
      pagination: res.pagination || { page: params.page || 1, limit: params.limit || data.length || 20, total: data.length },
    }
  },

  async getProduct(id: string, token?: string): Promise<AdminProductDetail> {
    const res = await adminFetch<{ data: AdminProductDetail }>(`/admin/products/${encodeURIComponent(id)}`, { token })
    return res.data
  },

  async createProduct(
    payload: {
      slug: string
      name: string
      description?: string
      status?: 'draft' | 'published' | 'archived'
      featured?: boolean
      rating?: number
      metaTitle?: string
      metaDescription?: string
      categoryIds?: string[]
    },
    token?: string
  ): Promise<AdminProductDetail> {
    const res = await adminFetch<{ data: AdminProductDetail }>('/admin/products', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    })
    return res.data
  },

  async updateProduct(
    id: string,
    payload: Record<string, any>,
    token?: string
  ): Promise<AdminProductDetail> {
    const res = await adminFetch<{ data: AdminProductDetail }>(`/admin/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    })
    return res.data
  },

  async deleteProduct(id: string, token?: string): Promise<void> {
    await adminFetch(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE', token })
  },

  async setProductCategories(id: string, categoryIds: string[], token?: string): Promise<AdminCategory[]> {
    const res = await adminFetch<{ data: AdminCategory[] }>(
      `/admin/products/${encodeURIComponent(id)}/categories`,
      {
        method: 'PUT',
        token,
        body: JSON.stringify({ categoryIds }),
      }
    )
    return Array.isArray(res.data) ? res.data : []
  },

  async createProductImageUploadSignature(
    productId: string,
    token?: string
  ): Promise<AdminProductImageUploadSignature> {
    const res = await adminFetch<{ data: AdminProductImageUploadSignature }>('/admin/uploads/sign', {
      method: 'POST',
      token,
      body: JSON.stringify({ productId }),
    })
    return res.data
  },

  async uploadProductImageFile(
    signature: AdminProductImageUploadSignature,
    file: File,
    onProgress?: (percentage: number) => void
  ): Promise<CloudinaryImageUpload> {
    if (
      typeof signature.uploadUrl !== 'string' ||
      typeof signature.fields !== 'object' ||
      signature.fields === null ||
      !Number.isFinite(signature.maxFileBytes) ||
      signature.maxFileBytes <= 0
    ) {
      throw new Error('The backend returned an invalid image upload signature.')
    }
    if (file.size > signature.maxFileBytes) {
      throw new Error(`The backend upload limit is ${Math.round(signature.maxFileBytes / 1024 / 1024)} MB.`)
    }
    return uploadToSignedCloudinary(signature, file, onProgress)
  },

  async addProductImage(
    productId: string,
    payload: {
      publicId?: string
      url?: string
      storageKey?: string
      alt?: string
      colour?: string
      position?: number
    },
    token?: string
  ): Promise<AdminProductImage> {
    const res = await adminFetch<{ data: AdminProductImage }>(
      `/admin/products/${encodeURIComponent(productId)}/images`,
      {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      }
    )
    return res.data
  },

  async deleteProductImage(imageId: string, token?: string): Promise<void> {
    await adminFetch(`/admin/images/${encodeURIComponent(imageId)}`, { method: 'DELETE', token })
  },

  async createVariant(
    productId: string,
    payload: {
      sku: string
      size?: string
      colour?: string
      priceKobo: number
      compareAtPriceKobo?: number
      weightGrams?: number
      position?: number
      initialQuantity?: number
    },
    token?: string
  ): Promise<AdminVariant> {
    const res = await adminFetch<{ data: AdminVariant }>(
      `/admin/products/${encodeURIComponent(productId)}/variants`,
      {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      }
    )
    return res.data
  },

  async updateVariant(
    variantId: string,
    payload: Record<string, any>,
    token?: string
  ): Promise<AdminVariant> {
    const res = await adminFetch<{ data: AdminVariant }>(
      `/admin/variants/${encodeURIComponent(variantId)}`,
      {
        method: 'PATCH',
        token,
        body: JSON.stringify(payload),
      }
    )
    return res.data
  },

  async deleteVariant(variantId: string, token?: string): Promise<void> {
    await adminFetch(`/admin/variants/${encodeURIComponent(variantId)}`, {
      method: 'DELETE',
      token,
    })
  },

  async updateInventory(
    variantId: string,
    payload: {
      quantity?: number
      reason?: 'restock' | 'return' | 'adjustment' | 'damage'
      note?: string
      lowStockThreshold?: number
      allowBackorder?: boolean
    },
    token?: string
  ): Promise<any> {
    const res = await adminFetch<{ data: any }>(`/admin/inventory/${encodeURIComponent(variantId)}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    })
    return res.data
  },

  async getInventoryMovements(variantId: string, token?: string): Promise<InventoryMovement[]> {
    const res = await adminFetch<{ data: InventoryMovement[] }>(
      `/admin/inventory/${encodeURIComponent(variantId)}/movements`,
      { token }
    )
    return Array.isArray(res.data) ? res.data : []
  },

  async getCategories(token?: string): Promise<AdminCategory[]> {
    const res = await adminFetch<{ data: AdminCategory[] }>('/admin/categories', { token })
    return Array.isArray(res.data) ? res.data : []
  },

  async getDeliveryFees(token?: string): Promise<AdminDeliveryFees> {
    const res = await adminFetch<{ data: AdminDeliveryFees }>('/admin/delivery-fees', { token })
    return {
      states: Array.isArray(res.data?.states) ? res.data.states : [],
      zones: Array.isArray(res.data?.zones) ? res.data.zones : [],
    }
  },

  async updateDeliveryFee(state: string, feeKobo: number, token?: string): Promise<void> {
    await adminFetch(`/admin/delivery-fees/${encodeURIComponent(state)}`, {
      method: 'PUT',
      token,
      body: JSON.stringify({ feeKobo }),
    })
  },

  async updateDeliveryZoneFee(zoneId: string, feeKobo: number, token?: string): Promise<void> {
    await adminFetch(`/admin/delivery-zones/${encodeURIComponent(zoneId)}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ feeKobo }),
    })
  },

  async createCategory(
    payload: { slug: string; name: string; description?: string; parentId?: string | null; position?: number },
    token?: string
  ): Promise<AdminCategory> {
    const res = await adminFetch<{ data: AdminCategory }>('/admin/categories', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    })
    return res.data
  },

  async updateCategory(
    id: string,
    payload: Record<string, any>,
    token?: string
  ): Promise<AdminCategory> {
    const res = await adminFetch<{ data: AdminCategory }>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    })
    return res.data
  },

  async deleteCategory(id: string, token?: string): Promise<void> {
    await adminFetch(`/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE', token })
  },

  async getOrders(
    params: { status?: string; page?: number; limit?: number } = {},
    token?: string
  ): Promise<PaginatedResult<AdminOrder>> {
    const qs = buildQuery({ status: params.status, page: params.page, limit: params.limit })
    const res = await adminFetch<{ data: AdminOrder[]; pagination?: PaginationMeta }>(
      `/admin/orders${qs}`,
      { token }
    )
    const data = Array.isArray(res.data) ? res.data : []
    return {
      data,
      pagination: res.pagination || { page: params.page || 1, limit: params.limit || data.length || 20, total: data.length },
    }
  },

  async getOrder(id: string, token?: string): Promise<AdminOrder> {
    const res = await adminFetch<{ data: AdminOrder }>(`/admin/orders/${encodeURIComponent(id)}`, { token })
    return res.data
  },

  async updateOrderStatus(
    id: string,
    payload: { status: OrderStatus; trackingNumber?: string; adminNotes?: string },
    token?: string
  ): Promise<AdminOrder> {
    const res = await adminFetch<{ data: AdminOrder }>(
      `/admin/orders/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        token,
        body: JSON.stringify(payload),
      }
    )
    return res.data
  },

  async updateOrderDeliveryAddress(
    id: string,
    payload: {
      deliveryAddress: string
      deliveryCity: string
      deliveryState: string
      deliveryPostalCode: string | null
    },
    token?: string
  ): Promise<AdminOrder> {
    const res = await adminFetch<{ data: AdminOrder }>(
      `/admin/orders/${encodeURIComponent(id)}/delivery-address`,
      { method: 'PATCH', token, body: JSON.stringify(payload) }
    )
    return res.data
  },

  async getCustomers(
    params: { search?: string; page?: number; limit?: number } = {},
    token?: string
  ): Promise<PaginatedResult<AdminCustomer>> {
    const qs = buildQuery({ search: params.search, page: params.page, limit: params.limit })
    const res = await adminFetch<{ data: AdminCustomer[]; pagination?: PaginationMeta }>(
      `/admin/customers${qs}`,
      { token }
    )
    const data = Array.isArray(res.data) ? res.data : []
    return {
      data,
      pagination: res.pagination || { page: params.page || 1, limit: params.limit || data.length || 20, total: data.length },
    }
  },

  async getCustomer(id: string, token?: string): Promise<AdminCustomer> {
    const res = await adminFetch<{ data: AdminCustomer }>(
      `/admin/customers/${encodeURIComponent(id)}`,
      { token }
    )
    return res.data
  },
}
