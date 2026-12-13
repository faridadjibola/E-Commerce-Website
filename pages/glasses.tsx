import type { NextPage } from 'next'
import Image from 'next/image'
import CatalogGrid from '../components/CatalogGrid'
import { useCatalogProducts } from '../lib/useCatalogProducts'
import PageMeta from '../components/PageMeta'

const Glasses: NextPage = () => {
  const { products, error, isLoading } = useCatalogProducts()
  const items = products.filter((product) => product.category.toLowerCase().includes('glass'))

  return (
    <div className="space-y-8">
      <PageMeta title="Fashion Glasses & Sunglasses" description="Explore Tochiwears sunglasses and fashion frames in standout shapes for everyday styling." canonicalPath="/glasses" />
      <section className="relative overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
        <div className="grid md:grid-cols-2">
          <div className="relative h-72 w-full md:h-full">
            <Image
              src="/products/oversized-square-shades/main.webp"
              alt="Oversized square sunglasses"
              fill
              priority
              className="object-cover"
            />
          </div>
          <div className="flex items-center justify-center bg-white p-8 md:p-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Featured collection</p>
              <h1 className="mt-3 text-3xl font-semibold text-gray-900 md:text-4xl">Glasses</h1>
              <p className="mt-3 max-w-md text-sm text-gray-600 md:text-base">
                Sleek silhouettes, everyday comfort, and statement styles designed to elevate every look.
              </p>
            </div>
          </div>
        </div>
      </section>

      <CatalogGrid products={items} error={error} isLoading={isLoading} />
    </div>
  )
}

export default Glasses
