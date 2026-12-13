import type { FormEvent } from 'react'
import type { NextPage } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { LockKeyhole, LoaderCircle, ShieldCheck } from 'lucide-react'
import api, { ApiError } from '../lib/api'
import type { Order } from '../types/api'
import { useCart } from '../components/CartProvider'
import { useAuth } from '../components/AuthProvider'
import SafeImage from '../components/SafeImage'
import PageMeta from '../components/PageMeta'

const DELIVERY_OPTIONS = [
  { id: 'lagos', name: 'Lagos', price: 2000 },
  { id: 'abuja', name: 'Abuja', price: 3000 },
  { id: 'portharcourt', name: 'Port Harcourt', price: 3500 },
  { id: 'calabar', name: 'Calabar', price: 4000 },
  { id: 'kano', name: 'Kano', price: 4500 },
  { id: 'ibadan', name: 'Ibadan', price: 2500 },
  { id: 'benin', name: 'Benin City', price: 3000 },
  { id: 'enugu', name: 'Enugu', price: 3500 },
  { id: 'owerri', name: 'Owerri', price: 3000 },
  { id: 'warri', name: 'Warri', price: 3500 },
  { id: 'makurdi', name: 'Makurdi', price: 3500 },
  { id: 'ilorin', name: 'Ilorin', price: 3000 },
]

type CheckoutField = 'fullName' | 'email' | 'phone' | 'addressLine' | 'city' | 'state' | 'couponCode'
type CheckoutErrors = Partial<Record<CheckoutField, string>>

const formatNaira = (amount: number) => `₦${amount.toLocaleString('en-NG')}`

const Checkout: NextPage = () => {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { data: session } = useSession()
  const { items, subtotal, setQuantity, removeFromCart } = useCart()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(user?.email || '')
  const [phone, setPhone] = useState('')
  const [addressLine, setAddressLine] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [deliveryLocation, setDeliveryLocation] = useState('lagos')
  const [couponCode, setCouponCode] = useState('')
  const [errors, setErrors] = useState<CheckoutErrors>({})
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [paymentStep, setPaymentStep] = useState<'order' | 'payment'>('order')
  const [checkoutOrder, setCheckoutOrder] = useState<Order | null>(null)
  const [cartAction, setCartAction] = useState('')
  const [cartActionError, setCartActionError] = useState('')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const submitLock = useRef(false)
  const fieldRefs = useRef<Record<CheckoutField, HTMLInputElement | null>>({
    fullName: null,
    email: null,
    phone: null,
    addressLine: null,
    city: null,
    state: null,
    couponCode: null,
  })

  const selectedDelivery = DELIVERY_OPTIONS.find((option) => option.id === deliveryLocation) || DELIVERY_OPTIONS[0]
  const deliveryFee = subtotal > 0 ? selectedDelivery.price : 0
  const displayedSubtotal = checkoutOrder?.subtotal ?? subtotal
  const displayedDelivery = checkoutOrder?.deliveryFee ?? deliveryFee
  const displayedDiscount = checkoutOrder
    ? Math.max(0, checkoutOrder.subtotal + checkoutOrder.deliveryFee - checkoutOrder.total)
    : undefined
  const estimatedTotal = checkoutOrder?.total ?? subtotal + deliveryFee

  function invalidateSavedOrder() {
    setCheckoutOrder(null)
    if (typeof window !== 'undefined') window.sessionStorage.removeItem('checkoutOrderId')
  }

  function focusFirstInvalidField(nextErrors: CheckoutErrors) {
    const firstInvalidField = (Object.keys(fieldRefs.current) as CheckoutField[]).find(
      (field) => Boolean(nextErrors[field])
    )
    if (firstInvalidField) fieldRefs.current[firstInvalidField]?.focus()
  }

  async function changeCartItem(itemId: string, quantity: number) {
    if (cartAction) return
    setCartAction(itemId)
    setCartActionError('')
    try {
      if (quantity < 1) await removeFromCart(itemId)
      else await setQuantity(itemId, quantity)
      invalidateSavedOrder()
    } catch (requestError) {
      setCartActionError(
        requestError instanceof Error
          ? requestError.message
          : 'We could not update your bag. Please try again.'
      )
    } finally {
      setCartAction('')
    }
  }

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email)
  }, [user?.email, email])

  useEffect(() => {
    const profileName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim()
    if (profileName && !fullName) setFullName(profileName)
  }, [user?.firstName, user?.lastName, fullName])

  useEffect(() => {
    if (user?.phone && !phone) setPhone(user.phone)
  }, [user?.phone, phone])

  useEffect(() => {
    if (authLoading) return
    if (!user || !session?.backendToken) {
      router.replace(`/auth/signin?callbackUrl=${encodeURIComponent(router.asPath)}`)
    }
  }, [authLoading, user, router, router.asPath, session?.backendToken])

  const orderLines = useMemo(
    () =>
      items.map((item) => ({
        productId: item.productId,
        name: item.name || 'Product',
        quantity: item.quantity,
        price: typeof item.price === 'number' ? item.price : 0,
        image: item.image,
        variant: [item.size, item.colour].filter(Boolean).join(' · '),
      })),
    [items]
  )

  function renderOrderItems() {
    return orderLines.map((line, index) => {
      const cartItem = items[index]
      const itemKey = cartItem?.id || cartItem?.variantId || cartItem?.productId || line.productId
      const busy = cartAction === itemKey
      return (
        <div key={`${line.productId}-${index}`} className="flex gap-3 border-b border-gray-100 pb-4 last:border-0">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100">
            {line.image
              ? <SafeImage src={line.image} alt={line.name} fill sizes="64px" className="object-cover" />
              : <div className="flex h-full items-center justify-center text-xs text-gray-500">Tochiwears</div>}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-gray-900">{line.name}</p>
            {line.variant && <p className="mt-0.5 text-xs text-gray-500">{line.variant}</p>}
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                aria-label={`Decrease quantity of ${line.name}`}
                disabled={Boolean(cartAction) || submitting}
                onClick={() => void changeCartItem(itemKey, line.quantity - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-base disabled:opacity-50"
              >
                −
              </button>
              <span className="min-w-5 text-center text-sm" aria-label={`Quantity ${line.quantity}`}>{line.quantity}</span>
              <button
                type="button"
                aria-label={`Increase quantity of ${line.name}`}
                disabled={Boolean(cartAction) || submitting}
                onClick={() => void changeCartItem(itemKey, line.quantity + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-base disabled:opacity-50"
              >
                +
              </button>
              <button
                type="button"
                disabled={Boolean(cartAction) || submitting}
                onClick={() => void changeCartItem(itemKey, 0)}
                aria-label={`Remove ${line.name} from bag`}
                className="ml-1 min-h-8 px-1 text-xs font-medium text-red-700 underline underline-offset-2 disabled:opacity-50"
              >
                {busy ? 'Updating…' : 'Remove'}
              </button>
            </div>
          </div>
          <p className="shrink-0 text-sm font-semibold text-gray-900">{formatNaira(line.price * line.quantity)}</p>
        </div>
      )
    })
  }

  function renderTotals() {
    return (
      <dl className="space-y-3 border-t border-gray-200 pt-4 text-sm">
        <div className="flex justify-between gap-4 text-gray-600"><dt>Subtotal</dt><dd>{formatNaira(displayedSubtotal)}</dd></div>
        <div className="flex justify-between gap-4 text-gray-600">
          <dt>{checkoutOrder ? 'Shipping' : `Estimated shipping · ${selectedDelivery.name}`}</dt>
          <dd>{formatNaira(displayedDelivery)}</dd>
        </div>
        <div className="flex justify-between gap-4 text-gray-600">
          <dt>Discount</dt>
          <dd>{displayedDiscount !== undefined ? formatNaira(displayedDiscount) : couponCode.trim() ? 'Checked when order is prepared' : formatNaira(0)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-gray-100 pt-3 text-base font-bold text-gray-950">
          <dt>{checkoutOrder ? 'Order total' : 'Estimated total'}</dt>
          <dd>{formatNaira(estimatedTotal)}</dd>
        </div>
      </dl>
    )
  }

  function validate(): CheckoutErrors {
    const nextErrors: CheckoutErrors = {}
    if (fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.'
    const normalizedPhone = phone.trim().replace(/[\s()-]/g, '')
    if (!normalizedPhone) nextErrors.phone = 'Phone is required.'
    else if (!/^(\+?234|0)[789][01]\d{8}$/.test(normalizedPhone)) {
      nextErrors.phone = 'Enter a valid Nigerian phone number.'
    }
    if (addressLine.trim().length < 5) nextErrors.addressLine = 'Enter your street address.'
    if (city.trim().length < 2) nextErrors.city = 'Enter your city.'
    if (state.trim().length < 2) nextErrors.state = 'Enter your state.'
    return nextErrors
  }

  async function handlePay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    setError('')
    setStatus('')

    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField(nextErrors)
      return
    }
    if (!items.length) {
      setError('Your bag is empty. Add an item before checking out.')
      return
    }
    if (!session?.backendToken) {
      setError('Your session has expired. Please sign in again.')
      return
    }

    submitLock.current = true
    setPaymentStep('order')
    setStatus('Connecting to the store service and preparing your order. The first request may take a little longer while the service wakes up.')
    setSubmitting(true)
    try {
      const callbackUrl = `${window.location.origin}/checkout/complete`
      const savedOrderId = window.sessionStorage.getItem('checkoutOrderId')
      let order: Order

      if (savedOrderId) {
        order = await api.getOrder(savedOrderId, session.backendToken)
        setCheckoutOrder(order)
        if (order.status.toLowerCase() === 'paid') {
          await router.replace(`/checkout/complete?orderId=${encodeURIComponent(order.id)}`)
          return
        }
      } else {
        order = await api.createOrder(
          {
            userId: user?.id || user?.email || 'customer',
            items: items.map((item) => ({
              productId: item.productId,
              ...(item.variantId ? { variantId: item.variantId } : {}),
              quantity: item.quantity,
            })),
            address: {
              fullName: fullName.trim(),
              phone: phone.trim(),
              addressLine: addressLine.trim(),
              city: city.trim(),
              state: state.trim(),
              country: 'Nigeria',
            },
            customerEmail: email.trim().toLowerCase(),
            couponCode: couponCode.trim() || undefined,
            payment: { method: 'paystack' },
          },
          session.backendToken
        )
        window.sessionStorage.setItem('checkoutOrderId', order.id)
        setCheckoutOrder(order)
      }

      setPaymentStep('payment')
      setStatus(`Your order total is ${formatNaira(order.total)}. Connecting securely to Paystack…`)
      const payment = await api.payOrder(order.id, `${callbackUrl}?orderId=${encodeURIComponent(order.id)}`, session.backendToken)
      window.location.assign(payment.authorization_url)
    } catch (requestError) {
      setStatus('')
      if (requestError instanceof ApiError && requestError.errors?.length) {
        const fieldMap: Record<string, CheckoutField> = {
          customerEmail: 'email',
          email: 'email',
          customerPhone: 'phone',
          phone: 'phone',
          customerFirstName: 'fullName',
          customerLastName: 'fullName',
          fullName: 'fullName',
          deliveryAddress: 'addressLine',
          addressLine: 'addressLine',
          address: 'addressLine',
          deliveryCity: 'city',
          city: 'city',
          deliveryState: 'state',
          state: 'state',
          couponCode: 'couponCode',
        }
        const nextErrors: CheckoutErrors = {}
        const unassociatedErrors: string[] = []
        for (const fieldError of requestError.errors) {
          const checkoutField = fieldMap[fieldError.field]
          if (checkoutField && !nextErrors[checkoutField]) {
            nextErrors[checkoutField] = fieldError.message
          } else if (!checkoutField) {
            unassociatedErrors.push(fieldError.message)
          }
        }
        setErrors(nextErrors)
        setError(unassociatedErrors.join(' '))
        focusFirstInvalidField(nextErrors)
        return
      }
      if (requestError instanceof ApiError && requestError.status === 400 && /coupon|discount code/i.test(requestError.message)) {
        setErrors((current) => ({ ...current, couponCode: requestError.message }))
        fieldRefs.current.couponCode?.focus()
        return
      }
      setError(
        typeof window !== 'undefined' && !window.navigator.onLine
          ? 'You appear to be offline. Check your connection and try again.'
          : requestError instanceof Error
            ? requestError.message
            : 'We could not start your payment. Please try again.'
      )
    } finally {
      submitLock.current = false
      setSubmitting(false)
    }
  }

  if (authLoading || !user || !session?.backendToken) {
    return <p role="status" className="text-sm text-gray-600">Checking your sign-in…</p>
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-1 py-4 sm:px-0 sm:py-8">
      <PageMeta title="Secure Checkout" description="Enter your delivery details and pay securely for your Tochiwears order." canonicalPath="/checkout" noindex />
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Tochiwears · secure checkout</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl">Complete your order</h1>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-3 py-2 text-sm text-gray-700">
          <LockKeyhole className="h-4 w-4" aria-hidden="true" />
          <span>Secure</span>
        </div>
      </header>

      {!items.length ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <h2 className="text-lg font-semibold text-gray-900">Your bag is empty</h2>
          <p className="mt-2 text-sm text-gray-600">Add something you love before checking out.</p>
          <Link href="/shop" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-black px-5 text-sm font-semibold text-white hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2">
            Continue shopping
          </Link>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <form onSubmit={handlePay} noValidate className="space-y-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <details open={summaryOpen} onToggle={(event) => setSummaryOpen(event.currentTarget.open)} className="rounded-xl border border-gray-200 lg:hidden">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold text-gray-900">
                <span>Order summary · {items.length} {items.length === 1 ? 'item' : 'items'}</span>
                <span>{formatNaira(estimatedTotal)}</span>
              </summary>
              <div className="space-y-4 border-t border-gray-200 p-4">
                {renderOrderItems()}
                {renderTotals()}
              </div>
            </details>
            <section aria-labelledby="customer-heading">
              <h2 id="customer-heading" className="text-lg font-semibold text-gray-950">Delivery details</h2>
              <p className="mt-1 text-sm text-gray-600">We’ll use these details to deliver your order and send updates.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {([
                  { name: 'fullName', label: 'Full name', value: fullName, set: setFullName, type: 'text', autoComplete: 'name', wide: true },
                  { name: 'email', label: 'Email address', value: email, set: setEmail, type: 'email', autoComplete: 'email', wide: true },
                  { name: 'phone', label: 'Phone number', value: phone, set: setPhone, type: 'tel', autoComplete: 'tel', wide: true },
                  { name: 'addressLine', label: 'Street address', value: addressLine, set: setAddressLine, type: 'text', autoComplete: 'street-address', wide: true },
                  { name: 'city', label: 'City', value: city, set: setCity, type: 'text', autoComplete: 'address-level2', wide: false },
                  { name: 'state', label: 'State', value: state, set: setState, type: 'text', autoComplete: 'address-level1', wide: false },
                ] as const).map((field) => {
                  const fieldError = errors[field.name]
                  const inputId = `checkout-${field.name}`
                  return (
                    <div key={field.name} className={field.wide ? 'sm:col-span-2' : undefined}>
                      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-gray-800">{field.label}</label>
                      <input
                        ref={(element) => { fieldRefs.current[field.name] = element }}
                        id={inputId}
                        type={field.type}
                        required
                        autoComplete={field.autoComplete}
                        value={field.value}
                        onChange={(event) => {
                          invalidateSavedOrder()
                          field.set(event.target.value)
                          setErrors((current) => ({ ...current, [field.name]: undefined }))
                          setError('')
                        }}
                        aria-invalid={Boolean(fieldError)}
                        aria-describedby={fieldError ? `${inputId}-error` : undefined}
                        className={`min-h-12 w-full rounded-xl border bg-white px-3 text-base text-gray-950 outline-none transition placeholder:text-gray-400 focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 ${fieldError ? 'border-red-500' : 'border-gray-300'}`}
                      />
                      {fieldError && <p id={`${inputId}-error`} className="mt-1 text-sm text-red-700">{fieldError}</p>}
                    </div>
                  )
                })}
              </div>
            </section>

            <section aria-labelledby="location-heading" className="border-t border-gray-100 pt-5">
              <h2 id="location-heading" className="text-lg font-semibold text-gray-950">Delivery area</h2>
              <label htmlFor="delivery-location" className="mt-3 block text-sm font-medium text-gray-800">Choose the closest delivery area</label>
              <select id="delivery-location" value={deliveryLocation} onChange={(event) => { invalidateSavedOrder(); setDeliveryLocation(event.target.value) }} className="mt-1.5 min-h-12 w-full rounded-xl border border-gray-300 bg-white px-3 text-base text-gray-950 outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 sm:max-w-sm">
                {DELIVERY_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.name} · {formatNaira(option.price)}</option>)}
              </select>
              <p className="mt-2 text-xs text-gray-500">Delivery window: estimated 3–7 business days. Shipping is an estimate until the backend confirms your order.</p>
            </section>

            <section aria-labelledby="discount-heading" className="border-t border-gray-100 pt-5">
              <h2 id="discount-heading" className="text-lg font-semibold text-gray-950">Discount code</h2>
              <label htmlFor="coupon-code" className="mt-3 block text-sm font-medium text-gray-800">Code (optional)</label>
              <input
                ref={(element) => { fieldRefs.current.couponCode = element }}
                id="coupon-code"
                value={couponCode}
                onChange={(event) => {
                  invalidateSavedOrder()
                  setCouponCode(event.target.value)
                  setErrors((current) => ({ ...current, couponCode: undefined }))
                  setError('')
                }}
                autoComplete="off"
                placeholder="Enter code"
                aria-invalid={Boolean(errors.couponCode)}
                aria-describedby={errors.couponCode ? 'coupon-code-error' : undefined}
                className={`mt-1.5 min-h-11 w-full rounded-xl border px-3 text-base outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 sm:max-w-sm ${errors.couponCode ? 'border-red-500' : 'border-gray-300'}`}
              />
              {errors.couponCode && <p id="coupon-code-error" className="mt-1 text-sm text-red-700">{errors.couponCode}</p>}
              <p className="mt-1 text-xs text-gray-500">Discount codes are checked when the order is prepared.</p>
            </section>

            <section aria-labelledby="payment-heading" className="border-t border-gray-100 pt-5">
              <h2 id="payment-heading" className="text-lg font-semibold text-gray-950">Payment</h2>
              <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Pay securely with Paystack</p>
                    <p className="mt-1 text-sm text-gray-600">Choose card, bank transfer, or USSD on Paystack where available. Your payment details stay with the payment provider.</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-200 pt-3 text-xs font-medium text-gray-700">
                  <span className="rounded-full bg-white px-3 py-1.5">Encrypted payment</span>
                  <span className="rounded-full bg-white px-3 py-1.5">Paystack protected</span>
                  <span className="rounded-full bg-white px-3 py-1.5">No card details stored</span>
                </div>
              </div>
            </section>

            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
            {status && <p role="status" aria-live="polite" className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">{status}</p>}

            <div className="sticky bottom-0 z-10 -mx-4 border-t border-gray-200 bg-white/95 p-4 pb-5 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
              <nav aria-label="Checkout policies" className="mb-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-gray-600">
                <Link href="/terms" className="underline underline-offset-2">Terms</Link>
                <Link href="/shipping" className="underline underline-offset-2">Shipping</Link>
                <Link href="/returns" className="underline underline-offset-2">Returns</Link>
                <a href="https://wa.me/message/HLJIV7IE6GKAG1" target="_blank" rel="noreferrer" className="underline underline-offset-2">WhatsApp help</a>
              </nav>
              <button
                type="submit"
                disabled={submitting || Boolean(cartAction) || !items.length}
                aria-busy={submitting}
                className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-gray-950 px-5 text-base font-semibold text-white transition hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting
                  ? <><LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> {paymentStep === 'payment' ? 'Connecting to Paystack…' : 'Preparing your order…'}</>
                  : `Pay ${formatNaira(estimatedTotal)}`}
              </button>
              <p className="mt-2 text-center text-xs text-gray-500">The backend confirms your order total before Paystack opens.</p>
            </div>
          </form>

          <aside className="hidden rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 lg:block">
            <h2 className="text-lg font-semibold text-gray-950">Order summary</h2>
            <div className="mt-4 space-y-4">
              {renderOrderItems()}
            </div>

            <div className="mt-5">{renderTotals()}</div>
            {cartActionError && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{cartActionError}</p>}
            <p className="mt-4 rounded-xl bg-gray-50 p-3 text-xs leading-5 text-gray-600">Prices and availability are confirmed by the backend when your order is prepared. Shipping shown before then is an estimate.</p>
          </aside>
          {cartActionError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 lg:hidden">{cartActionError}</p>}
        </div>
      )}
    </div>
  )
}

export default Checkout
