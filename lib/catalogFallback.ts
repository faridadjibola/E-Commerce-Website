import seedProducts from '../scripts/products.seed.json'
import { normalizeBackendProduct } from './normalizeBackendProduct'

export function getSeedCatalog() {
  return seedProducts.map((product) => ({
    ...normalizeBackendProduct({
      ...product,
      id: product.slug,
      sku: product.slug,
      images: [`/products/${product.slug}/main.webp`],
    }),
    stock: 0,
    catalogFallback: true,
  }))
}

export const STATIC_CATALOG_FALLBACK = getSeedCatalog()
