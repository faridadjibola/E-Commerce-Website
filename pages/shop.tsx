/// <reference types="react" />
import React, { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import PageMeta from '../components/PageMeta'
import ProductCard from '../components/ProductCard'
import { useCatalogProducts } from '../lib/useCatalogProducts'

const Shop: React.FC = () => {
  const router = useRouter()
  const initialQuery = typeof router.query.search === 'string'
    ? router.query.search
    : typeof router.query.q === 'string'
      ? router.query.q
      : ''
  const categoryParam = typeof router.query.category === 'string' ? router.query.category : 'all'
  const [searchTerm, setSearchTerm] = useState(initialQuery.trim())
  const [selectedCategory, setSelectedCategory] = useState(categoryParam)
  const [selectedGender, setSelectedGender] = useState('all')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [sortBy, setSortBy] = useState('featured')
  const { products: allProducts, error, isLoading } = useCatalogProducts()

  useEffect(() => {
    const nextQuery = typeof router.query.search === 'string'
      ? router.query.search
      : typeof router.query.q === 'string'
        ? router.query.q
        : ''
    setSearchTerm(nextQuery.trim())
  }, [router.query.search, router.query.q])

  useEffect(() => {
    setSelectedCategory(categoryParam)
  }, [categoryParam])

  const categories = useMemo(() => {
    return ['all', ...new Set(allProducts.map((product) => product.category))]
  }, [allProducts])

  const products = useMemo(() => {
    const normalizedQuery = searchTerm.trim().toLocaleLowerCase()
    const filtered = allProducts.filter((product) => {
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory
      const matchesGender = selectedGender === 'all' || product.gender === selectedGender || product.gender === 'unisex'
      const matchesStock = !inStockOnly || product.stock > 0
      const searchableText = [product.name, product.category, product.gender, product.description, product.sku, product.slug]
        .join(' ')
        .toLocaleLowerCase()
      const matchesQuery = !normalizedQuery || searchableText.includes(normalizedQuery)
      return matchesCategory && matchesGender && matchesStock && matchesQuery
    })

    return filtered.sort((a, b) => {
      const aPrice = a.discount ?? a.price
      const bPrice = b.discount ?? b.price
      if (sortBy === 'featured') return Number(Boolean(b.featured)) - Number(Boolean(a.featured))
      if (sortBy === 'newest') return Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || '')
      if (sortBy === 'price-asc') return aPrice - bPrice
      if (sortBy === 'price-desc') return bPrice - aPrice
      if (sortBy === 'rating') return (b.rating ?? 0) - (a.rating ?? 0)
      return 0
    })
  }, [allProducts, searchTerm, selectedCategory, selectedGender, inStockOnly, sortBy])

  const applyFilters = (nextSearch: string, nextCategory: string) => {
    const query: Record<string, string> = {}
    const normalizedSearch = nextSearch.trim()
    if (normalizedSearch) query.search = normalizedSearch
    if (nextCategory !== 'all') query.category = nextCategory
    router.push({ pathname: '/shop', query }, undefined, { shallow: true })
  }

  const clearFilters = () => {
    setSearchTerm('')
    setSelectedCategory('all')
    setSelectedGender('all')
    setInStockOnly(false)
    setSortBy('featured')
    router.push('/shop', undefined, { shallow: true })
  }

  return (
    <div>
      <PageMeta title="Shop All Accessories" description="Browse Tochiwears jewelry, watches, belts, glasses, and other modern accessories." canonicalPath="/shop" />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Collection</p>
          <h1 className="mt-1 text-3xl font-semibold text-gray-900">Shop</h1>
        </div>
        <p className="text-sm text-gray-600">Showing {products.length} product{products.length === 1 ? '' : 's'}</p>
      </div>

      {searchTerm.trim() && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
          Showing results for <span className="font-medium text-gray-950">“{searchTerm.trim()}”</span>
        </div>
      )}

      <div className="flex flex-col gap-6 md:flex-row">
        <aside className="w-full shrink-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:w-72 md:bg-gray-50">
          <div className="mb-4">
            <label htmlFor="shop-search" className="mb-2 block font-medium text-gray-900">Search</label>
            <input
              id="shop-search"
              type="search"
              value={searchTerm}
              onChange={(event) => {
                const value = event.target.value
                setSearchTerm(value)
                applyFilters(value, selectedCategory)
              }}
              placeholder="Search products..."
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
            />
          </div>

          <div className="mb-4">
            <h4 className="mb-2 font-semibold text-gray-900">Categories</h4>
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => {
                const isActive = selectedCategory === category
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(category)
                      applyFilters(searchTerm, category)
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${isActive ? 'border-black bg-black text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-100'}`}
                  >
                    {category === 'all' ? 'All' : category}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-4 text-sm text-gray-700">
            <div>
              <label htmlFor="gender" className="mb-2 block font-medium text-gray-900">Collection</label>
              <select id="gender" value={selectedGender} onChange={(event) => setSelectedGender(event.target.value)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 outline-none focus:border-gray-400">
                <option value="all">All collections</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="unisex">Unisex</option>
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
              In stock only
            </label>
          </div>

          <button type="button" onClick={clearFilters} className="mt-4 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100">
            Clear filters
          </button>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-600">Find your next everyday essential.</p>
            <label htmlFor="sort" className="sr-only">Sort products</label>
            <select id="sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-gray-400">
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="rating">Top rated</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          {error && allProducts.length === 0 ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-12 text-center text-sm text-red-700">
              The product catalog is temporarily unavailable. Please try again shortly.
            </div>
          ) : isLoading ? (
            <div role="status" className="rounded-xl border border-gray-200 bg-gray-50 px-5 py-12 text-center text-sm text-gray-600">
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-5 py-12 text-center text-sm text-gray-600">
              {allProducts.length === 0
                ? 'No published products yet.'
                : 'No products found. Try a different keyword, category, or clear the current filters.'}
            </div>
          ) : (
            <>
              {error && <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Showing saved catalog details while live prices and availability reconnect.</p>}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => <ProductCard key={product.id} product={product} />)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
    </div>
  )
}

export default Shop
