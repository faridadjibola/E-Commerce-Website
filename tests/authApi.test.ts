import { signIn } from 'next-auth/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addToCart, createOrder, getOrder, getOrders, loginUser, logoutBackend, payOrder } from '../lib/api'

vi.mock('next-auth/react', () => ({
  getSession: vi.fn(),
  signIn: vi.fn(),
}))

describe('loginUser', () => {
  beforeEach(() => {
    vi.mocked(signIn).mockReset()
  })

  it('uses the NextAuth credentials provider and returns success', async () => {
    vi.mocked(signIn).mockResolvedValueOnce({
      error: null,
      ok: true,
      status: 200,
      url: null,
    })

    await expect(loginUser('user@example.com', 'password', true)).resolves.toEqual({ ok: true })
    expect(signIn).toHaveBeenCalledWith('credentials', {
      redirect: false,
      email: 'user@example.com',
      password: 'password',
      rememberMe: 'true',
    })
  })

  describe('cart API', () => {
    it('adds an item through the same-origin backend proxy and reloads the cart', async () => {
      const fetchMock = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: async () => ({ data: { id: 'cart-item-1' } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            data: [{
              id: 'cart-item-1',
              productId: 'product-1',
              variantId: 'variant-1',
              quantity: 1,
              unitPriceKobo: 129900,
            }],
          }),
        })
      vi.stubGlobal('fetch', fetchMock)

      try {
        await expect(
          addToCart({ productId: 'product-1', variantId: 'variant-1', quantity: 1 }, 'backend-token')
        ).resolves.toMatchObject([
          { id: 'cart-item-1', productId: 'product-1', variantId: 'variant-1', quantity: 1, price: 1299 },
        ])

        expect(fetchMock).toHaveBeenNthCalledWith(
          1,
          '/api/backend/cart',
          expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ variantId: 'variant-1', quantity: 1 }),
            headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
          })
        )
        expect(fetchMock).toHaveBeenNthCalledWith(
          2,
          '/api/backend/cart',
          expect.objectContaining({
            headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
          })
        )
      } finally {
        vi.unstubAllGlobals()
      }
    })
  })

  it('returns a NextAuth sign-in error', async () => {
    vi.mocked(signIn).mockResolvedValueOnce({
      error: 'CredentialsSignin',
      ok: false,
      status: 401,
      url: null,
    })

    await expect(loginUser('user@example.com', 'wrong-password')).resolves.toEqual({
      ok: false,
      error: 'CredentialsSignin',
    })
  })

  it('sends backend logout as a keepalive request', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await logoutBackend('backend-token')
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/auth\/logout$/),
        expect.objectContaining({
          method: 'POST',
          keepalive: true,
          headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('sends the backend token on authenticated order requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [] }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await expect(getOrders('backend-token')).resolves.toEqual([])
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/orders$/),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('sends the order API delivery fields, profile overrides, and a discount code', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        data: {
          id: 'order-123',
          status: 'pending',
          total: 12000,
          items: [],
        },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await createOrder({
        items: [{ productId: 'product-1', quantity: 1 }],
        address: {
          fullName: 'Ada Buyer',
          phone: '+2348012345678',
          addressLine: '12 Market Road',
          city: 'Lagos',
          state: 'Ogun',
          country: 'Nigeria',
        },
        customerEmail: 'ada@example.com',
        couponCode: 'WELCOME10',
        payment: { method: 'paystack' },
      }, 'backend-token')

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/backend/orders',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            customerFirstName: 'Ada',
            customerLastName: 'Buyer',
            customerEmail: 'ada@example.com',
            customerPhone: '+2348012345678',
            deliveryAddress: '12 Market Road',
            deliveryCity: 'Lagos',
            deliveryState: 'Ogun',
            couponCode: 'WELCOME10',
          }),
          headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('uses the verified order response fields for the success receipt', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          id: 'order-123',
          status: 'paid',
          total: 12000,
          createdAt: '2026-12-10T10:00:00.000Z',
          paidAt: '2026-12-10T10:02:00.000Z',
          receiptSentAt: '2026-12-10T10:02:01.000Z',
          customerEmail: 'ada@example.com',
          payment: { method: 'Paystack', reference: 'payment-123' },
          items: [],
        },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await expect(getOrder('order-123', 'backend-token')).resolves.toMatchObject({
        id: 'order-123',
        status: 'paid',
        paidAt: '2026-12-10T10:02:00.000Z',
        receiptSentAt: '2026-12-10T10:02:01.000Z',
        customerEmail: 'ada@example.com',
        payment: { method: 'Paystack', reference: 'payment-123' },
      })
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/backend/orders/order-123',
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('starts payment for the created order with its completion callback', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          paymentReference: 'payment-ref',
          checkoutUrl: 'https://paystack.example/checkout',
          amountKobo: 4799700,
        },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await expect(
        payOrder('order/123', 'https://store.example/checkout/complete?orderId=order%2F123', 'backend-token')
      ).resolves.toEqual({
        reference: 'payment-ref',
        authorization_url: 'https://paystack.example/checkout',
      })
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/backend/orders/order%2F123/pay',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ callbackUrl: 'https://store.example/checkout/complete?orderId=order%2F123' }),
          headers: expect.objectContaining({ Authorization: 'Bearer backend-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects a payment response without a redirect URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ reference: 'payment-ref' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await expect(payOrder('order-123', 'https://store.example/checkout/complete')).rejects.toThrow(
        'The payment service returned an invalid checkout response.'
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
