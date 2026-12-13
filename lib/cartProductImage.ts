import type { CartItem, Product } from '../types/api'

export function getCartProductImage(item: CartItem, products: Product[]): string {
  if (item.image) return item.image

  const product = products.find(
    (candidate) =>
      candidate.id === item.productId ||
      candidate.slug === item.productId ||
      candidate.id === item.variantId ||
      candidate.variants?.some(
        (variant) => variant.id === item.productId || variant.id === item.variantId
      )
  )

  return product?.images[0] || '/products/placeholder.svg'
}
