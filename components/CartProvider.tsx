import React, { createContext, useContext, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { CartItem } from '../types/api'
import api, { isExternalBackend } from '../lib/api'
import { getAllProducts } from '../lib/products'

type CartContextType = {
  items: CartItem[]
  addToCart: (productId: string, quantity?: number, variantId?: string) => Promise<void>
  setQuantity: (itemIdOrProductId: string, quantity: number) => Promise<void>
  removeFromCart: (itemIdOrProductId: string) => Promise<void>
  clearCart: () => Promise<void>
  subtotal: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([])
  const { data: session, status } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined

  useEffect(() => {
    if (isExternalBackend() && status === 'loading') return
    if (isExternalBackend() && status === 'unauthenticated') {
      setItems([])
      return
    }

    ;(async () => {
      try {
        const c = await api.getCart(backendToken)
        setItems(c)
      } catch {
        setItems([])
      }
    })()
  }, [status, backendToken])

  async function addToCart(productId: string, quantity = 1, variantId?: string) {
    if (isExternalBackend() && !backendToken) {
      throw new Error('Please sign in to add items to your cart.')
    }
    const updated = await api.addToCart({ productId, variantId, quantity }, backendToken)
    setItems(updated)
  }

  function findCartItem(itemIdOrProductId: string) {
    return items.find(
      (item) =>
        item.id === itemIdOrProductId ||
        item.productId === itemIdOrProductId ||
        item.variantId === itemIdOrProductId
    )
  }

  async function removeFromCart(itemIdOrProductId: string) {
    const existing = findCartItem(itemIdOrProductId)
    const targetId = isExternalBackend()
      ? existing?.id || itemIdOrProductId
      : existing?.productId || itemIdOrProductId
    const updated = await api.removeFromCart(targetId, backendToken)
    setItems(updated)
  }

  async function setQuantity(itemIdOrProductId: string, quantity: number) {
    if (quantity <= 0) {
      await removeFromCart(itemIdOrProductId)
      return
    }
    const current = findCartItem(itemIdOrProductId)
    if (current?.quantity === quantity) return

    if (isExternalBackend() && current?.id) {
      const updated = await api.updateCartItem(current.id, quantity, backendToken)
      setItems(updated)
      return
    }

    const targetId = current?.productId || itemIdOrProductId
    await api.removeFromCart(current?.id || targetId, backendToken)
    const updated = await api.addToCart(
      { productId: targetId, variantId: current?.variantId, quantity },
      backendToken
    )
    setItems(updated)
  }

  async function clearCart() {
    await api.clearCart(backendToken)
    setItems([])
  }

  const products = getAllProducts()
  const subtotal = items.reduce((sum, item) => {
    if (typeof item.price === 'number') {
      return sum + item.price * item.quantity
    }
    const product = products.find((p) => p.id === item.productId)
    if (!product) return sum
    return sum + (product.discount ?? product.price) * item.quantity
  }, 0)

  return (
    <CartContext.Provider value={{ items, addToCart, setQuantity, removeFromCart, clearCart, subtotal }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

export default CartContext
