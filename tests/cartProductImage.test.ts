import { describe, expect, it } from 'vitest'
import { getCartProductImage } from '../lib/cartProductImage'
import type { CartItem, Product } from '../types/api'

const product = {
  id: 'product-1',
  slug: 'silver-oval-sunglasses',
  images: ['https://cdn.example.com/sunglasses.webp'],
  variants: [{ id: 'variant-1' }],
} as Product

describe('getCartProductImage', () => {
  it('uses the cart image when it is present', () => {
    const item = { productId: 'product-1', quantity: 1, image: '/cart-image.webp' } as CartItem

    expect(getCartProductImage(item, [product])).toBe('/cart-image.webp')
  })

  it('finds product images by product, slug, or variant identifier', () => {
    expect(getCartProductImage({ productId: 'product-1', quantity: 1 }, [product])).toBe(product.images[0])
    expect(getCartProductImage({ productId: 'silver-oval-sunglasses', quantity: 1 }, [product])).toBe(product.images[0])
    expect(getCartProductImage({ productId: 'variant-1', quantity: 1 }, [product])).toBe(product.images[0])
  })

  it('uses the standard product placeholder when no catalog image matches', () => {
    expect(getCartProductImage({ productId: 'missing-product', quantity: 1 }, [product])).toBe(
      '/products/placeholder.svg'
    )
  })
})
