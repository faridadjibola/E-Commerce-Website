import type { NextPage } from 'next'
import Image from 'next/image'
import CatalogGrid from '../components/CatalogGrid'
import { useCatalogProducts } from '../lib/useCatalogProducts'
import PageMeta from '../components/PageMeta'

const Belts: NextPage = () => {
  const { products, error, isLoading } = useCatalogProducts()
  const items = products.filter((product) => product.category.toLowerCase().includes('belt'))

  return (
    <div className="space-y-8">
      <PageMeta title="Premium Belts" description="Shop Tochiwears men's and unisex belts, from everyday woven styles to bold statement buckles." canonicalPath="/belts" />
      <section className="relative overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
        <div className="grid md:grid-cols-2">
          <div className="relative h-72 w-full md:h-full">
            <Image
              src="/products/oversized-buckle-leather-belt/main.webp"
              alt="Oversized buckle leather belt"
              fill
              priority
              className="object-cover"
            />
          </div>
          <div className="flex items-center justify-center bg-white p-8 md:p-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Featured collection</p>
              <h1 className="mt-3 text-3xl font-semibold text-gray-900 md:text-4xl">Belts</h1>
              <p className="mt-3 max-w-md text-sm text-gray-600 md:text-base">
                Structured essentials that bring sharp finishing details to everyday styling.
              </p>
            </div>
          </div>
        </div>
      </section>

      <CatalogGrid products={items} error={error} isLoading={isLoading} />
    </div>
  )
}

export default Belts
