import type { FormEvent } from 'react'
import { useState } from 'react'
import type { GetStaticProps, NextPage } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import PageMeta from '../components/PageMeta'
import ProductCard from '../components/ProductCard'
import RevealCard from '../components/RevealCard'
import { useCatalogProducts } from '../lib/useCatalogProducts'
import { BACKEND_BASE_URL } from '../lib/backendConfig'
import { normalizeBackendProduct } from '../lib/normalizeBackendProduct'
import type { Product } from '../types/api'
import seedProducts from '../scripts/products.seed.json'

type HomeProps = {
  initialProducts: Product[]
}

function getSeedCatalog(): Product[] {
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

export const getStaticProps: GetStaticProps<HomeProps> = async () => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const response = await fetch(`${BACKEND_BASE_URL}/api/products`, { signal: controller.signal })
    if (!response.ok) throw new Error(`Catalog request failed with HTTP ${response.status}`)

    const payload = await response.json()
    const rawProducts = payload?.data ?? payload
    if (!Array.isArray(rawProducts)) throw new Error('Catalog response was not a product list')

    const products = rawProducts.map(normalizeBackendProduct)
    return {
      props: { initialProducts: products.length ? products : getSeedCatalog() },
      revalidate: 300,
    }
  } catch (error) {
    console.warn('Unable to pre-render the live product catalog; using the static catalog until ISR retries.', error)
    return { props: { initialProducts: getSeedCatalog() }, revalidate: 300 }
  } finally {
    clearTimeout(timeout)
  }
}

const featuredCategories = [
  { title: 'Jewelry', href: '/jewelry', image: '/products/cuban-link-chain/main.webp', alt: 'Cuban Link Chain jewelry' },
  { title: 'Wristwatches', href: '/watches', image: '/products/oversized-chronograph-watch/main.webp', alt: 'Oversized chronograph wristwatch' },
  { title: 'Belts', href: '/belts', image: '/products/oversized-buckle-leather-belt/main.webp', alt: 'Oversized buckle leather belt' },
  { title: 'Glasses', href: '/glasses', image: '/products/oversized-square-shades/main.webp', alt: 'Oversized square sunglasses' },
]

const Home: NextPage<HomeProps> = ({ initialProducts }) => {
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [newsletterMessage, setNewsletterMessage] = useState('')
  const { products, error: catalogError, isLoading: catalogLoading } = useCatalogProducts(initialProducts)
  const newArrivals = [...products]
    .sort((a, b) => Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || ''))
    .slice(0, 6)
  const bestSellers = [...products].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 6)
  const trendingNow = products.filter((product) => product.discount).slice(0, 6)

  async function handleNewsletterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNewsletterStatus('submitting')
    setNewsletterMessage('')

    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to subscribe right now.')
      setNewsletterStatus('success')
      setNewsletterMessage(data.message)
      setNewsletterEmail('')
    } catch (error) {
      setNewsletterStatus('error')
      setNewsletterMessage(error instanceof Error ? error.message : 'Unable to subscribe right now.')
    }
  }

  const ProductSection = ({
    title,
    items,
    href,
    reveal = false,
  }: {
    title: string
    items: typeof products
    href: string
    reveal?: boolean
  }) => (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
        <Link href={href} className="inline-flex items-center text-sm font-medium text-gray-700 transition hover:text-gray-900">
          View all →
        </Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {items.map((product, index) => (
          reveal ? (
            <RevealCard key={product.id} className="h-full" delay={(index % 4) * 0.1}>
              <ProductCard product={product} slowImageZoom />
            </RevealCard>
          ) : (
            <ProductCard key={product.id} product={product} />
          )
        ))}
      </div>
    </section>
  )

  return (
    <div>
      <PageMeta title="Tochiwears | Premium Belts, Jewelry, Watches & Glasses in Nigeria" description="Shop premium belts, jewelry, watches and glasses at Tochiwears Nigeria. Discover statement accessories, secure checkout and nationwide delivery." canonicalPath="/" />
      <div className="space-y-9 sm:space-y-12">
        <section className="relative overflow-hidden rounded-2xl border border-gray-200 bg-black sm:rounded-[22px]">
          <div className="relative h-[350px] sm:h-[410px] md:h-[560px]">
            <Image
            src="/images/home-hero.webp"
            alt="Street fashion accessory styling"
            fill
            sizes="100vw"
            priority
            className="absolute inset-0 h-full w-full object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/20" />
          <div className="relative z-10 flex h-full items-center">
            <div className="container mx-auto px-4 text-white">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/85 sm:text-xs sm:tracking-[0.32em]">Street premium</p>
              <h1 className="mt-3 max-w-xl text-3xl font-black leading-tight sm:text-4xl md:text-6xl">City-ready essentials for everyday style.</h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/90 sm:mt-4 sm:text-base md:text-lg">Statement accessories for the streets, the studio, and every stop between.</p>
              <div className="mt-5 flex flex-wrap items-center gap-4 sm:mt-6">
                <Link href="/shop" className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-white px-5 text-sm font-semibold text-black shadow-sm transition hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black">Shop all accessories</Link>
                <div className="flex items-center gap-3 text-sm font-medium text-white/90">
                  <Link href="/men" className="underline underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Men</Link>
                  <span aria-hidden="true">·</span>
                  <Link href="/women" className="underline underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Women</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold text-gray-900 sm:text-2xl">Featured Categories</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {featuredCategories.map((category, index) => (
            <RevealCard key={category.href} className="h-full" delay={(index % 4) * 0.1}>
              <Link href={category.href} className="group block h-full overflow-hidden rounded-lg border bg-white">
                <div className="relative h-48 overflow-hidden">
                  <Image
                    src={category.image}
                    alt={category.alt}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="h-full w-full object-cover object-center motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/15" />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900">{category.title}</h3>
                  <div className="mt-2 text-sm text-gray-600">Shop Now →</div>
                </div>
              </Link>
            </RevealCard>
          ))}
        </div>
      </section>

      {catalogError && products.length === 0 ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-700">
          The product catalog is temporarily unavailable. Please try again shortly.
        </p>
      ) : catalogLoading ? (
        <p role="status" className="py-6 text-center text-sm text-gray-600">Loading products...</p>
      ) : products.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-600">No published products yet.</p>
      ) : (
        <>
          {catalogError && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">Showing saved catalog details while live prices and availability reconnect.</p>}
          <ProductSection title="New Arrivals" items={newArrivals} href="/shop" reveal />
          <ProductSection title="Best Sellers" items={bestSellers} href="/shop" reveal />
          <ProductSection title="Trending Now" items={trendingNow} href="/shop" />

          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold text-gray-900">Curated for You</h2>
              <Link href="/shop" className="inline-flex items-center text-sm font-medium text-gray-700 transition hover:text-gray-900">
                View all →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {products.slice(0, 8).map((product, index) => (
                <RevealCard key={product.id} className="h-full" delay={(index % 4) * 0.1}>
                  <ProductCard product={product} slowImageZoom />
                </RevealCard>
              ))}
            </div>
          </section>
        </>
      )}

      <section>
        <div className="flex items-center justify-between rounded-lg bg-gray-800 p-8 text-white">
          <div>
            <h3 className="text-2xl font-semibold">Complete the Look</h3>
            <p className="mt-2">Street-ready accessories for the hustle, the hangout, and every move in between.</p>
          </div>
          <Link href="/shop" className="rounded-md bg-white px-4 py-2 text-black">Shop Now</Link>
        </div>
      </section>

      <section>
        <div className="rounded-lg border p-6 text-center">
          <h3 className="text-xl font-semibold text-gray-900">Join the Tochiwears Family</h3>
          <p className="mt-2 text-sm text-gray-600">Get updates about new collections, special offers and exclusive deals.</p>
          <form onSubmit={handleNewsletterSubmit} className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">Email address</label>
            <input id="newsletter-email" type="email" required maxLength={254} value={newsletterEmail} onChange={(event) => setNewsletterEmail(event.target.value)} placeholder="Email address" autoComplete="email" className="w-full min-w-0 rounded-md border px-3 py-2 sm:w-80 sm:rounded-r-none" aria-describedby={newsletterMessage ? 'newsletter-message' : undefined} />
            <button type="submit" disabled={newsletterStatus === 'submitting'} className="min-h-11 rounded-md bg-black px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-60 sm:rounded-l-none">
              {newsletterStatus === 'submitting' ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
          {newsletterMessage && <p id="newsletter-message" role={newsletterStatus === 'error' ? 'alert' : 'status'} className={`mt-3 text-sm ${newsletterStatus === 'error' ? 'text-red-700' : 'text-gray-700'}`}>{newsletterMessage}</p>}
        </div>
      </section>
    </div>
    </div>
  )
}

export default Home
