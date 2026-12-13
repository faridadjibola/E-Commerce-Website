import Link from 'next/link'
import { useState } from 'react'
import { Product } from '../types/api'
import { useCart } from './CartProvider'
import SafeImage from './SafeImage'

const ProductCard: React.FC<{ product: Product; slowImageZoom?: boolean }> = ({ product, slowImageZoom = false }) => {
  const price = product.discount ?? product.price
  const { addToCart } = useCart()
  const [adding, setAdding] = useState(false)
  const [feedback, setFeedback] = useState('')
  const activeVariants = product.variants?.filter((variant) => variant.active !== false) || []
  const hasOptions = Boolean(
    product.colors?.length ||
    product.sizes?.length ||
    activeVariants.length > 1
  )
  const canPurchase = !product.catalogFallback && (product.stock > 0 ||
    product.allowBackorder === true ||
    activeVariants.some((variant) =>
      Number(variant.availableQty ?? product.stock) > 0 || variant.allowBackorder === true
    ))
  const variantId = product.variantId || activeVariants.find((variant) =>
    Number(variant.availableQty ?? product.stock) > 0 || variant.allowBackorder === true
  )?.id
  const imageMotionClass = slowImageZoom
    ? 'motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105'
    : 'motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105'

  async function handleQuickAdd() {
    setAdding(true)
    setFeedback('')
    try {
      await addToCart(product.id, 1, variantId)
      setFeedback('Added to your bag.')
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Unable to add this item right now.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1 hover:shadow-lg">
      <Link href={`/product/${product.slug}`} className="flex flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-900">
        <div className="relative aspect-[4/5] overflow-hidden bg-gray-100">
          <SafeImage src={product.images[0]} alt={`${product.name} product photo`} width={600} height={600} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className={`h-full w-full object-cover ${imageMotionClass}`} />
        </div>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <div className="mb-2 flex min-h-5 flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
            {product.featured && (
              <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">Featured</span>
            )}
            {product.newArrival && (
              <span className="rounded-full bg-violet-50 px-2 py-1 text-violet-700">New</span>
            )}
            {typeof product.discount === 'number' && product.discount < product.price && (
              <span className="rounded-full bg-rose-50 px-2 py-1 text-rose-700">Sale</span>
            )}
            <span className={`rounded-full px-2 py-1 ${product.stock > 0 ? 'bg-emerald-50 text-emerald-700' : product.allowBackorder ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
              {product.catalogFallback ? 'Availability updating' : product.stock > 0 ? 'In stock' : product.allowBackorder ? 'Available on backorder' : 'Out of stock'}
            </span>
          </div>
          <h3 className="min-h-[2.75rem] text-sm font-semibold leading-5 text-gray-900 sm:text-base">{product.name}</h3>
          <div className="mt-auto flex items-center justify-between gap-3 pt-3">
            <div className="text-base font-bold text-gray-900 sm:text-lg">
              {product.catalogFallback ? 'Live price unavailable' : price > 0 ? `₦${price.toLocaleString()}` : 'Price unavailable'}
            </div>
            {typeof product.discount === 'number' && product.discount < product.price && (
              <span className="text-xs text-gray-500 line-through">₦{product.price.toLocaleString()}</span>
            )}
            <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700">
              <span aria-hidden="true">★</span>
              <span>{product.rating ?? 0}</span>
            </div>
          </div>
        </div>
      </Link>
      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        {hasOptions && canPurchase ? (
          <Link
            href={`/product/${product.slug}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-gray-300 px-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900"
          >
            Choose options
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={!canPurchase || adding}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gray-950 px-3 text-sm font-semibold text-white transition hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
          >
            {adding ? 'Adding…' : product.catalogFallback ? 'Updating catalog…' : !canPurchase ? 'Out of stock' : feedback.startsWith('Added') ? 'Added to bag' : 'Add to bag'}
          </button>
        )}
        {feedback && (
          <p role={feedback.startsWith('Added') ? 'status' : 'alert'} className={`mt-2 text-xs ${feedback.startsWith('Added') ? 'text-emerald-700' : 'text-red-700'}`}>
            {feedback}
          </p>
        )}
      </div>
    </article>
  )
}

export default ProductCard
