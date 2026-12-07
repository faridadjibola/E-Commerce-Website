import { signIn } from 'next-auth/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getOrders, loginUser, payOrder } from '../lib/api'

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

  it('starts payment for the created order with its completion callback', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        reference: 'payment-ref',
        authorization_url: 'https://paystack.example/checkout',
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
        expect.stringMatching(/\/orders\/order%2F123\/pay$/),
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
