import Link from 'next/link'
import PageMeta from '../components/PageMeta'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <PageMeta title="Page Not Found" description="This Tochiwears page could not be found. Browse the latest accessories or contact our support team." noindex />
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gray-500">404 · Page not found</p>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">Looks like this page moved.</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-gray-600">
        The link may be outdated, or the page may no longer be available. Browse the latest Tochiwears collection instead.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gray-950 px-5 text-sm font-semibold text-white transition hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
          Shop all accessories
        </Link>
        <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 px-5 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
          Contact support
        </Link>
      </div>
    </div>
  )
}
