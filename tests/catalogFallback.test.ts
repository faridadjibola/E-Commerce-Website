import { describe, expect, it } from 'vitest'
import { STATIC_CATALOG_FALLBACK } from '../lib/catalogFallback'

describe('static catalog fallback', () => {
  it('keeps unavailable fallback products visible but not purchasable', () => {
    expect(STATIC_CATALOG_FALLBACK).toHaveLength(24)
    expect(STATIC_CATALOG_FALLBACK.every((product) => product.catalogFallback && product.stock === 0)).toBe(true)
  })
})
