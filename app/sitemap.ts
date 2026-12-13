import { BACKEND_BASE_URL } from '../lib/backendConfig'
import { SITE_URL } from '../lib/metadata'

export const revalidate = 300

const publicPaths = [
  '/',
  '/shop',
  '/men',
  '/women',
  '/belts',
  '/jewelry',
  '/watches',
  '/glasses',
  '/about',
  '/contact',
  '/faq',
  '/shipping',
  '/returns',
  '/privacy',
  '/terms',
  '/tracking',
]

export default async function sitemap() {
  const lastModified = new Date()
  const entries = publicPaths.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: path === '/' ? 'daily' : 'weekly',
    priority: path === '/' ? 1 : 0.7,
  }))

  try {
    const response = await fetch(`${BACKEND_BASE_URL}/api/products`, {
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error(`Catalog request failed with HTTP ${response.status}`)
    const payload = await response.json()
    const products = payload?.data ?? payload
    if (!Array.isArray(products)) throw new Error('Catalog response was not a product list')

    entries.push(
      ...products
        .filter((product) => typeof product?.slug === 'string' && product.slug)
        .map((product) => ({
          url: `${SITE_URL}/product/${encodeURIComponent(product.slug)}`,
          lastModified: product.updatedAt ? new Date(product.updatedAt) : lastModified,
          changeFrequency: 'weekly',
          priority: 0.8,
        }))
    )
  } catch (error) {
    console.warn('Unable to include product URLs in the sitemap.', error)
  }

  return entries
}
