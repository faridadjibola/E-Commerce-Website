import { getSession, signIn } from 'next-auth/react'
import {
  Product,
  User,
  CartItem,
  Order,
  OrderItem,
  CreateOrderRequest,
  PaystackInitResponse,
  PaymentInitResponse,
  OrderPaymentResponse,
} from '../types/api'
import { normalizeBackendProduct } from './normalizeBackendProduct'
import { BACKEND_BASE_URL } from './backendConfig'

const BASE = BACKEND_BASE_URL

export const isExternalBackend = () => Boolean(BASE)

export class ApiError extends Error {
  status: number
  details?: Record<string, any>
  errors?: { field: string; message: string }[]
  constructor(
    message: string,
    status: number,
    details?: Record<string, any>,
    errors?: { field: string; message: string }[]
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
    this.errors = errors
  }
}

async function resolveAuthToken(explicitToken?: string): Promise<string | undefined> {
  if (explicitToken) return explicitToken
  if (!BASE || typeof window === 'undefined') return undefined
  const session = await getSession().catch(() => null)
  return (session as any)?.backendToken || undefined
}

async function fetchJson<T>(
  path: string,
  opts: RequestInit & { token?: string; sameOrigin?: boolean; backendProxy?: boolean } = {}
): Promise<T> {
  const { token, sameOrigin, backendProxy, headers: customHeaders, ...rest } = opts
  const baseUrl = sameOrigin || backendProxy ? '' : BASE
  const authToken = sameOrigin ? undefined : await resolveAuthToken(token)

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(customHeaders as Record<string, string> | undefined),
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`
  }

  let res: Response
  try {
    const url = backendProxy ? `/api/backend${path}` : `${baseUrl}${path}`
    res = await fetch(url, {
      ...rest,
      headers,
      // Omit credentials for cross-origin Bearer APIs (Render returns Access-Control-Allow-Origin: *)
      ...(baseUrl ? {} : { credentials: 'include' as RequestCredentials }),
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError('We could not reach the store service. Please check your connection and try again.', 0)
    }
    throw error
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}))
    const message =
      (typeof errBody?.error === 'string' && errBody.error) ||
      errBody?.error?.message ||
      errBody?.message ||
      res.statusText ||
      'Request failed'
    const details = errBody?.details && typeof errBody.details === 'object' ? errBody.details : undefined
    const errors = Array.isArray(errBody?.errors)
      ? errBody.errors.filter(
          (item: any) => typeof item?.field === 'string' && typeof item?.message === 'string'
        )
      : undefined
    throw new ApiError(message, res.status, details, errors)
  }

  if (res.status === 204) return undefined as T
  return res.json()
}

function unwrapData<T>(payload: any): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return payload.data as T
  }
  return payload as T
}

function normalizeCartItems(payload: any): CartItem[] {
  const unwrapped = unwrapData<any>(payload)
  const rawList = Array.isArray(unwrapped)
    ? unwrapped
    : Array.isArray(unwrapped?.items)
      ? unwrapped.items
      : []

  return rawList.map((item: any) => {
    const unitKobo = item?.unitPriceKobo ?? item?.priceKobo ?? item?.variant?.priceKobo
    const rawImage =
      item?.image ??
      item?.imageUrl ??
      item?.productImage ??
      item?.product?.image ??
      item?.product?.imageUrl ??
      item?.product?.images?.[0]
    const image = typeof rawImage === 'string' ? rawImage : rawImage?.url ?? rawImage?.src
    const unitPrice =
      typeof item?.price === 'number'
        ? item.price
        : unitKobo !== undefined
          ? Math.round(Number(unitKobo) / 100)
          : undefined

    return {
      ...(item?.id ? { id: String(item.id) } : {}),
      productId: String(
        item?.productId ??
          item?.variant?.productId ??
          item?.product?.id ??
          item?.variantId ??
          item?.variant?.id ??
          ''
      ),
      ...(item?.variantId || item?.variant?.id
        ? { variantId: String(item?.variantId ?? item?.variant?.id) }
        : {}),
      quantity: Number(item?.quantity ?? 1),
      ...(item?.productName || item?.name || item?.product?.name
        ? { name: String(item?.productName || item?.name || item?.product?.name) }
        : {}),
      ...(unitPrice !== undefined ? { price: unitPrice } : {}),
      ...(typeof image === 'string' && image
        ? { image }
        : {}),
      ...(item?.size || item?.variant?.size ? { size: item?.size || item?.variant?.size } : {}),
      ...(item?.colour || item?.variant?.colour
        ? { colour: item?.colour || item?.variant?.colour }
        : {}),
    }
  })
}

function normalizeOrder(raw: any): Order {
  const o = unwrapData<any>(raw)
  const rawItems = Array.isArray(o?.items) ? o.items : []
  const items: OrderItem[] = rawItems.map((it: any) => {
    const unitKobo = it?.unitPriceKobo ?? it?.priceKobo
    const price =
      typeof it?.price === 'number'
        ? it.price
        : unitKobo !== undefined
          ? Math.round(Number(unitKobo) / 100)
          : 0
    return {
      productId: String(it?.productId ?? it?.variantId ?? ''),
      ...(it?.variantId ? { variantId: String(it.variantId) } : {}),
      name: String(it?.productName || it?.name || 'Product'),
      price,
      quantity: Number(it?.quantity ?? 1),
    }
  })

  const toNaira = (nairaVal: any, koboVal: any) =>
    typeof nairaVal === 'number'
      ? nairaVal
      : koboVal !== undefined
        ? Math.round(Number(koboVal) / 100)
        : 0

  return {
    id: String(o?.id ?? ''),
    userId: String(o?.userId ?? ''),
    items,
    subtotal: toNaira(o?.subtotal, o?.subtotalKobo),
    deliveryFee: toNaira(o?.deliveryFee, o?.deliveryFeeKobo),
    total: toNaira(o?.total, o?.totalKobo),
    status: String(o?.status ?? 'pending'),
    createdAt: String(o?.createdAt ?? new Date().toISOString()),
    ...(o?.paidAt || o?.payment?.paidAt
      ? { paidAt: String(o?.paidAt || o?.payment?.paidAt) }
      : {}),
    ...(o?.receiptSentAt
      ? { receiptSentAt: String(o.receiptSentAt) }
      : {}),
    ...(o?.customerEmail || o?.email
      ? { customerEmail: String(o?.customerEmail || o?.email) }
      : {}),
    address: o?.address || {
      fullName: o?.customerName,
      phone: o?.customerPhone,
      addressLine: o?.deliveryAddress,
      city: o?.deliveryCity,
      state: o?.deliveryState,
      country: 'Nigeria',
    },
    payment: o?.payment || (o?.paymentMethod
      ? { method: o.paymentMethod, ...(o?.paymentReference ? { reference: String(o.paymentReference) } : {}) }
      : undefined),
  }
}

function splitFullName(name: string): { firstName: string; lastName?: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 1) return { firstName: parts[0] || '' }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

// Products
export async function getProducts(): Promise<Product[]> {
  const res = await fetchJson<any>('/api/products')
  const list = unwrapData<any[]>(res)
  return Array.isArray(list) ? list.map(normalizeBackendProduct) : []
}

export async function getProduct(slug: string): Promise<Product> {
  if (!BASE) {
    const res = await fetchJson<any>(`/api/products?slug=${encodeURIComponent(slug)}`)
    return normalizeBackendProduct(res)
  }
  const res = await fetchJson<any>(`/api/products/${encodeURIComponent(slug)}`)
  return normalizeBackendProduct(unwrapData<any>(res))
}

// Auth (login uses NextAuth credentials; signup/password recovery hit Render when NEXT_PUBLIC_API_BASE is set)
export async function loginUser(
  email: string,
  password: string,
  rememberMe = false
): Promise<{ ok: boolean; error?: string }> {
  const result = await signIn('credentials', {
    redirect: false,
    email,
    password,
    rememberMe: String(rememberMe),
  })

  return result?.error ? { ok: false, error: result.error } : { ok: Boolean(result?.ok) }
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
  phone?: string
): Promise<User> {
  if (!BASE) {
    const res = await fetchJson<any>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, ...(phone ? { phone } : {}), password }),
    })
    return res?.user ?? res
  }

  const { firstName, lastName } = splitFullName(name)
  const res = await fetchJson<any>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(phone ? { phone } : {}),
    }),
  })
  const data = unwrapData<any>(res)
  return {
    id: String(data?.userId ?? ''),
    name,
    email: String(data?.email ?? email),
    role: data?.role,
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const path = BASE ? '/auth/request-password-reset' : '/api/auth/forgot-password'
  await fetchJson<any>(path, {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  })
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  if (!BASE) {
    await fetchJson<any>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password: newPassword }),
    })
    return
  }
  await fetchJson<any>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  })
}

export async function logoutBackend(token?: string): Promise<void> {
  if (!BASE) return
  await fetchJson<any>('/auth/logout', { method: 'POST', token, keepalive: true }).catch(() => undefined)
}

// Cart
export async function getCart(token?: string): Promise<CartItem[]> {
  const path = BASE ? '/cart' : '/api/cart'
  const res = await fetchJson<any>(path, { token, backendProxy: Boolean(BASE) })
  return normalizeCartItems(res)
}

export async function addToCart(
  item: { productId: string; variantId?: string; quantity: number },
  token?: string
): Promise<CartItem[]> {
  if (!BASE) {
    const res = await fetchJson<CartItem[]>('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ productId: item.productId, quantity: item.quantity }),
    })
    return normalizeCartItems(res)
  }

  const variantId = item.variantId || item.productId
  await fetchJson<any>('/cart', {
    method: 'POST',
    token,
    backendProxy: true,
    body: JSON.stringify({ variantId, quantity: item.quantity }),
  })
  return getCart(token)
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
  token?: string
): Promise<CartItem[]> {
  if (!BASE) {
    await removeFromCart(itemId, token)
    return addToCart({ productId: itemId, quantity }, token)
  }

  await fetchJson<any>(`/cart/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    token,
    backendProxy: true,
    body: JSON.stringify({ quantity }),
  })
  return getCart(token)
}

export async function removeFromCart(itemIdOrProductId: string, token?: string): Promise<CartItem[]> {
  if (!BASE) {
    const res = await fetchJson<CartItem[]>(
      `/api/cart?productId=${encodeURIComponent(itemIdOrProductId)}`,
      { method: 'DELETE' }
    )
    return normalizeCartItems(res)
  }

  await fetchJson<any>(`/cart/${encodeURIComponent(itemIdOrProductId)}`, {
    method: 'DELETE',
    token,
    backendProxy: true,
  })
  return getCart(token)
}

export async function clearCart(token?: string): Promise<CartItem[]> {
  if (!BASE) {
    const current = await getCart()
    for (const it of current) {
      await removeFromCart(it.productId)
    }
    return []
  }

  await fetchJson<any>('/cart', { method: 'DELETE', token, backendProxy: true })
  return []
}

// Orders
export async function createOrder(payload: CreateOrderRequest, token?: string): Promise<Order> {
  if (!BASE) {
    const res = await fetchJson<any>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return normalizeOrder(res)
  }

  const { firstName, lastName } = splitFullName(payload.address.fullName)
  const res = await fetchJson<any>('/orders', {
    method: 'POST',
    token,
    backendProxy: true,
    body: JSON.stringify({
      customerFirstName: firstName,
      ...(lastName ? { customerLastName: lastName } : {}),
      customerEmail: payload.customerEmail?.trim().toLowerCase(),
      customerPhone: payload.address.phone,
      deliveryAddress: payload.address.addressLine,
      deliveryCity: payload.address.city,
      deliveryState: payload.address.state.trim(),
      ...(payload.address.postalCode ? { deliveryPostalCode: payload.address.postalCode } : {}),
      ...(payload.customerNotes ? { customerNotes: payload.customerNotes } : {}),
      ...(payload.couponCode?.trim() ? { couponCode: payload.couponCode.trim() } : {}),
    }),
  })
  return normalizeOrder(res)
}

export async function getOrder(orderId: string, token?: string): Promise<Order> {
  const path = BASE ? `/orders/${encodeURIComponent(orderId)}` : `/api/orders/${encodeURIComponent(orderId)}`
  const res = await fetchJson<any>(path, { token, backendProxy: Boolean(BASE) })
  return normalizeOrder(res)
}

export async function payOrder(
  orderId: string,
  callbackUrl: string,
  token?: string
): Promise<OrderPaymentResponse> {
  const res = await fetchJson<any>(`/orders/${encodeURIComponent(orderId)}/pay`, {
    method: 'POST',
    token,
    backendProxy: true,
    body: JSON.stringify({ callbackUrl }),
  })
  const payment = unwrapData<any>(res)
  const reference = payment?.paymentReference ?? payment?.reference
  const authorizationUrl = payment?.checkoutUrl ?? payment?.authorization_url
  if (
    typeof reference !== 'string' ||
    typeof authorizationUrl !== 'string' ||
    !authorizationUrl
  ) {
    throw new ApiError('The payment service returned an invalid checkout response.', 502)
  }
  return {
    reference,
    authorization_url: authorizationUrl,
  }
}

export async function getOrders(token?: string): Promise<Order[]> {
  const path = BASE ? '/orders' : '/api/orders'
  const res = await fetchJson<any>(path, { token })
  const list = unwrapData<any[]>(res)
  return Array.isArray(list) ? list.map(normalizeOrder) : []
}

// Payments (served by local Next.js API routes until Render backend exposes payment endpoints)
export async function initiatePaystack(amount: number, email: string): Promise<PaystackInitResponse> {
  return fetchJson<PaystackInitResponse>('/api/payments/paystack/initiate', {
    method: 'POST',
    sameOrigin: true,
    body: JSON.stringify({ amount, email }),
  })
}

export async function initiateMoniepoint(amount: number, email: string): Promise<PaymentInitResponse> {
  return fetchJson<PaymentInitResponse>('/api/payments/moniepoint/initiate', {
    method: 'POST',
    sameOrigin: true,
    body: JSON.stringify({ amount, email }),
  })
}

export async function initiateBankTransfer(amount: number, email: string): Promise<PaymentInitResponse> {
  return fetchJson<PaymentInitResponse>('/api/payments/bank/initiate', {
    method: 'POST',
    sameOrigin: true,
    body: JSON.stringify({ amount, email }),
  })
}

export async function initiateCard(amount: number, email: string): Promise<PaymentInitResponse> {
  return fetchJson<PaymentInitResponse>('/api/payments/card/initiate', {
    method: 'POST',
    sameOrigin: true,
    body: JSON.stringify({ amount, email }),
  })
}

const api = {
  getProducts,
  getProduct,
  registerUser,
  requestPasswordReset,
  resetPassword,
  logoutBackend,
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  createOrder,
  getOrders,
  getOrder,
  payOrder,
  initiatePaystack,
  initiateMoniepoint,
  initiateBankTransfer,
  initiateCard,
}

export default api
