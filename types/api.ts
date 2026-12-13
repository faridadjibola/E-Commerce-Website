export type ProductVariant = {
  id: string
  sku: string
  size?: string | null
  colour?: string | null
  priceKobo: number
  compareAtPriceKobo?: number | null
  active?: boolean
  availableQty?: string | number
  allowBackorder?: boolean
}

export type Product = {
  id: string
  name: string
  slug: string
  price: number
  discount?: number
  rating?: number
  category: string
  gender: 'men' | 'women' | 'unisex'
  images: string[]
  sku: string
  stock: number
  description: string
  sizes?: string[]
  colors?: string[]
  variantId?: string
  variants?: ProductVariant[]
  featured?: boolean
  allowBackorder?: boolean
  publishedAt?: string
  newArrival?: boolean
  catalogFallback?: boolean
}

export type User = {
  id: string
  name: string
  email: string
  role?: string
}

export type CartItem = {
  id?: string
  productId: string
  variantId?: string
  quantity: number
  name?: string
  price?: number
  image?: string
  size?: string | null
  colour?: string | null
}

export type OrderItem = {
  productId: string
  variantId?: string
  name: string
  price: number
  quantity: number
}

export type Order = {
  id: string
  userId: string
  items: OrderItem[]
  subtotal: number
  deliveryFee: number
  total: number
  status: string
  createdAt: string
  paidAt?: string
  receiptSentAt?: string
  customerEmail?: string
  address?: {
    fullName?: string
    phone?: string
    addressLine?: string
    city?: string
    state?: string
    country?: string
  }
  payment?: {
    method?: string
    reference?: string
  }
}

export type CreateOrderRequest = {
  userId?: string
  items: { productId: string; variantId?: string; quantity: number }[]
  address: {
    fullName: string
    phone: string
    addressLine: string
    city: string
    state: string
    country: string
    postalCode?: string
  }
  payment: {
    method: 'paystack' | 'opay' | 'card' | 'bank' | 'moniepoint'
  }
  customerEmail?: string
  customerNotes?: string
  couponCode?: string
}

export type PaystackInitResponse = {
  reference: string
  authorization_url: string
}

export type OrderPaymentResponse = {
  reference: string
  authorization_url: string
}

export type PaymentInitResponse = {
  reference: string
  authorization_url?: string
  // bank transfer details
  account_number?: string
  account_name?: string
  bank_name?: string
}
