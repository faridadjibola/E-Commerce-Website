import Link from 'next/link'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { useSession } from 'next-auth/react'
import { ReactNode, useEffect, useState } from 'react'
import {
  FolderTree,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Package,
  ShieldAlert,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react'
import { useAuth } from '../AuthProvider'
import { isAdminRole } from '../../lib/admin'
import { adminApi, AuthMeUser } from '../../lib/adminApi'
import { ApiError } from '../../lib/api'

type AdminLayoutProps = {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/delivery-fees', label: 'Delivery fees', icon: Truck },
  { href: '/admin/customers', label: 'Customers', icon: Users },
]

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
  const router = useRouter()
  const { data: session, status } = useSession()
  const { logout } = useAuth()
  const [authState, setAuthState] = useState<'checking' | 'authorized' | 'forbidden' | 'error'>('checking')
  const [me, setMe] = useState<AuthMeUser | null>(null)
  const [slowNotice, setSlowNotice] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authAttempt, setAuthAttempt] = useState(0)

  const backendToken = (session as any)?.backendToken as string | undefined
  const sessionRole = (session?.user as { role?: string } | undefined)?.role
  const isLoggedInAdmin = status === 'authenticated' && Boolean(backendToken) && isAdminRole(sessionRole)

  useEffect(() => {
    const timer = window.setTimeout(() => setSlowNotice(true), 4500)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (status === 'loading') return

    if (status === 'unauthenticated' || !backendToken) {
      router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}`)
      return
    }
    if (!isAdminRole(sessionRole)) {
      setAuthState('forbidden')
      return
    }

    let cancelled = false
    setAuthState('checking')
    setAuthError('')
    ;(async () => {
      try {
        const currentUser = await adminApi.getMe(backendToken)
        if (cancelled) return
        if (!isAdminRole(currentUser.role)) {
          setAuthState('forbidden')
          return
        }
        setMe(currentUser)
        setAuthState('authorized')
      } catch (err) {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}&sessionExpired=1`)
          return
        }
        if (err instanceof ApiError && err.status === 403) {
          setAuthState('forbidden')
          return
        }
        setAuthError(err instanceof Error ? err.message : 'Unable to verify your admin session.')
        setAuthState('error')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [status, backendToken, router, session, sessionRole, authAttempt])

  if (status === 'loading') {
    return (
      <>
        <Head><title>Loading account | Tochiwears Admin</title><meta name="robots" content="noindex,nofollow" /></Head>
        <p role="status" className="text-sm text-gray-600">Loading your account...</p>
      </>
    )
  }

  if (!isLoggedInAdmin) return null

  if (authState === 'checking') {
    return (
      <>
        <Head><title>{title} | Tochiwears Admin</title><meta name="robots" content="noindex,nofollow" /></Head>
        <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <LoaderCircle className="h-7 w-7 animate-spin text-gray-800" aria-hidden="true" />
          <p className="mt-4 text-sm font-medium text-gray-900">Verifying admin session...</p>
          {slowNotice && (
            <p className="mt-2 max-w-md text-xs text-gray-500">
              The backend server is waking up from sleep. First load on Render can take up to 50 seconds.
            </p>
          )}
        </div>
      </>
    )
  }

  if (authState === 'forbidden') {
    return (
      <>
        <Head><title>Access denied | Tochiwears Admin</title><meta name="robots" content="noindex,nofollow" /></Head>
        <div className="flex min-h-[55vh] items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">403</p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900">No access</h1>
          <p className="mt-2 text-sm text-gray-600">
            You are signed in, but only admin or super_admin accounts can access the dashboard.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
            >
              Go back home
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Sign out
            </button>
            </div>
          </div>
        </div>
      </>
    )
  }

  if (authState === 'error') {
    return (
      <>
        <Head><title>Session verification failed | Tochiwears Admin</title><meta name="robots" content="noindex,nofollow" /></Head>
        <div className="flex min-h-[55vh] items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-gray-900">Could not verify access</h1>
          <p role="alert" className="mt-2 text-sm text-red-700">{authError}</p>
          <button
            type="button"
            onClick={() => setAuthAttempt((attempt) => attempt + 1)}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
          >
            Try again
          </button>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
    <Head><title>{title} | Tochiwears Admin</title><meta name="robots" content="noindex,nofollow" /></Head>
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Admin navigation">
            {NAV_ITEMS.map((item) => {
              const active = item.exact
                ? router.pathname === item.href
                : router.pathname === item.href || router.pathname.startsWith(`${item.href}/`)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-black text-white shadow-sm'
                      : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center gap-3 text-xs text-gray-600">
            <div className="hidden text-right sm:block">
              <div className="font-medium text-gray-900">{me?.email || session?.user?.email}</div>
              <div className="uppercase tracking-wider text-gray-500">
                {me?.role || (session?.user as any)?.role}
              </div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {subtitle && (
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">{subtitle}</p>
            )}
            <h1 className="mt-1 text-2xl font-semibold text-gray-900 sm:text-3xl">{title}</h1>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>

      {children}
    </div>
    </>
  )
}
