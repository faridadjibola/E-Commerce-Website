import { describe, expect, it } from 'vitest'
import { normalizeBackendProduct } from '../lib/normalizeBackendProduct'

describe('normalizeBackendProduct', () => {
  it('maps backend category objects, image objects, variant prices, and stock', () => {
    const product = normalizeBackendProduct({
      id: 'product-1',
      name: 'Leather belt',
      slug: 'leather-belt',
      categories: [{ slug: 'belt', name: 'Belts' }],
      images: [{ url: 'https://cdn.example.com/belt.webp', position: 0 }],
      variants: [
        { id: 'inactive', active: false, sku: 'OLD', priceKobo: 100000, availableQty: 20 },
        {
          id: 'variant-1',
          active: true,
          sku: 'BELT-1',
          priceKobo: 650000,
          compareAtPriceKobo: 800000,
          availableQty: 3,
          allowBackorder: false,
          colour: 'Black',
          size: 'M',
        },
      ],
      totalAvailableQty: '3',
      featured: true,
      publishedAt: '2025-01-01T00:00:00.000Z',
    })

    expect(product.category).toBe('belts')
    expect(product.images).toEqual(['https://cdn.example.com/belt.webp'])
    expect(product.price).toBe(8000)
    expect(product.discount).toBe(6500)
    expect(product.stock).toBe(3)
    expect(product.variantId).toBe('variant-1')
    expect(product.colors).toEqual(['Black'])
    expect(product.featured).toBe(true)
    expect(product.gender).toBe('unisex')
  })

  it('normalizes string categories and skips empty image URLs', () => {
    const product = normalizeBackendProduct({
      category: 'Wristwatch',
      images: ['', { url: 'https://cdn.example.com/watch.webp' }],
      variants: [
        { id: 'inactive', active: false, sku: 'OLD', priceKobo: 100000, availableQty: 20 },
        { id: 'active', active: true, sku: 'WATCH-1', priceKobo: 200000, availableQty: 2 },
      ],
    })

    expect(product.category).toBe('watches')
    expect(product.images).toEqual(['https://cdn.example.com/watch.webp'])
    expect(product.stock).toBe(2)
  })

  it('uses product SKU prefixes to correct the known backend category mismatches', () => {
    const belt = normalizeBackendProduct({
      category: 'jewelry',
      sku: 'BELT-STUD-BLK-M',
    })
    const sunglasses = normalizeBackendProduct({
      category: 'watches',
      sku: 'SUN-SHIELD-GUN',
    })

    expect(belt.category).toBe('belts')
    expect(sunglasses.category).toBe('glasses')
  })

  it('exposes backend backorder availability when an active variant allows it', () => {
    const product = normalizeBackendProduct({
      variants: [
        { id: 'backorder', active: true, sku: 'BACKORDER', priceKobo: 200000, availableQty: 0, allowBackorder: true },
      ],
    })

    expect(product.stock).toBe(0)
    expect(product.allowBackorder).toBe(true)
  })
})
