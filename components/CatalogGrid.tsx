import ProductCard from './ProductCard'
import type { Product } from '../types/api'

type CatalogGridProps = {
  products: Product[]
  isLoading: boolean
  error?: Error
  emptyMessage?: string
}

export default function CatalogGrid({
  products,
  isLoading,
  error,
  emptyMessage = 'No products in this collection yet.',
}: CatalogGridProps) {
  if (isLoading) {
    return <p role="status" className="py-8 text-center text-sm text-gray-600">Loading products...</p>
  }

  if (error) {
    return <p role="alert" className="py-8 text-center text-sm text-red-700">The product catalog is temporarily unavailable. Please try again shortly.</p>
  }

  if (products.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-600">{emptyMessage}</p>
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  )
}
