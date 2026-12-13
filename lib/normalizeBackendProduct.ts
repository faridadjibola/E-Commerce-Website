import type { Product, ProductVariant } from '../types/api'

function normalizeCategory(value: unknown, sku: string): string {
  if (sku.startsWith('BELT-')) return 'belts'
  if (sku.startsWith('SUN-')) return 'glasses'

  const category = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (category.includes('belt')) return 'belts'
  if (category.includes('watch')) return 'watches'
  if (category.includes('glass') || category.includes('sunglass')) return 'glasses'
  if (category.includes('jewel')) return 'jewelry'
  return category || 'jewelry'
}

export function normalizeBackendProduct(raw: any): Product {
  const variants: ProductVariant[] = Array.isArray(raw?.variants) ? raw.variants : []
  const activeVariants = variants.filter((variant) => variant.active !== false)
  const primary = activeVariants[0] || variants[0]
  const priceKobo = Number(primary?.priceKobo ?? raw?.priceKobo ?? 0)
  const compareAtKobo = Number(primary?.compareAtPriceKobo ?? raw?.compareAtPriceKobo ?? 0)
  const hasCompareDiscount = compareAtKobo > priceKobo

  const price =
    typeof raw?.price === 'number'
      ? raw.price
      : hasCompareDiscount
        ? Math.round(compareAtKobo / 100)
        : Math.round(priceKobo / 100)

  const discount =
    typeof raw?.discount === 'number'
      ? raw.discount
      : hasCompareDiscount
        ? Math.round(priceKobo / 100)
        : undefined

  const totalStock = raw?.totalAvailableQty != null
    ? Number(raw.totalAvailableQty)
    : variants.length
      ? variants.reduce(
        (sum, variant) => sum + (variant.active === false ? 0 : Math.max(0, Number(variant.availableQty ?? 0))),
        0
      )
      : Number(raw?.stock ?? 0)
  const allowBackorder = activeVariants.some(
    (variant) => variant.allowBackorder === true && Number(variant.priceKobo) > 0
  )

  const colors = Array.from(
    new Set(activeVariants.map((variant) => variant.colour).filter((colour): colour is string => Boolean(colour)))
  )
  const sizes = Array.from(
    new Set(activeVariants.map((variant) => variant.size).filter((size): size is string => Boolean(size)))
  )

  const images = Array.isArray(raw?.images)
    ? raw.images
      .map((image: any) => typeof image === 'string' ? image : image?.url)
      .filter((url: unknown): url is string => typeof url === 'string' && Boolean(url.trim()))
    : []

  const firstCategory = Array.isArray(raw?.categories) ? raw.categories[0] : raw?.category
  const categoryValue = typeof firstCategory === 'string'
    ? firstCategory
    : firstCategory?.slug || firstCategory?.name || raw?.category?.slug || raw?.category?.name
  const sku = String(primary?.sku || raw?.sku || raw?.slug || '')
  const gender = ['men', 'women', 'unisex'].includes(raw?.gender) ? raw.gender : 'unisex'

  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    slug: String(raw?.slug ?? ''),
    price,
    ...(discount !== undefined ? { discount } : {}),
    ...(raw?.rating !== undefined ? { rating: Number(raw.rating) } : {}),
    category: normalizeCategory(categoryValue, sku),
    gender,
    images: images.length ? images : ['/products/placeholder.svg'],
    sku,
    stock: Number.isFinite(totalStock) ? totalStock : 0,
    description: String(raw?.description || ''),
    ...(sizes.length ? { sizes } : {}),
    ...(colors.length ? { colors } : {}),
    ...(primary?.id ? { variantId: String(primary.id) } : {}),
    ...(variants.length ? { variants } : {}),
    ...(typeof raw?.featured === 'boolean' ? { featured: raw.featured } : {}),
    ...(allowBackorder ? { allowBackorder: true } : {}),
    ...(raw?.publishedAt ? { publishedAt: String(raw.publishedAt) } : {}),
    ...(typeof raw?.newArrival === 'boolean' ? { newArrival: raw.newArrival } : {}),
  }
}
