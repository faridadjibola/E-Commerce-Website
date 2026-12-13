import type { NextApiRequest, NextApiResponse } from 'next'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../pages/api/backend/[...path]'

function createResponse() {
  const response = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: '',
    setHeader(name: string, value: string) {
      this.headers[name] = value
      return this
    },
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(value: unknown) {
      this.body = JSON.stringify(value)
      return this
    },
    end(value = '') {
      this.body = value
      return this
    },
  }
  return response as unknown as NextApiResponse & typeof response
}

describe('admin backend proxy', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('forwards allowed admin requests and bearer auth to the backend', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { totalOrders: 3 } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)
    const res = createResponse()

    await handler(
      {
        method: 'GET',
        query: { path: ['admin', 'stats'], page: '1' },
        headers: { authorization: 'Bearer admin-token' },
      } as unknown as NextApiRequest,
      res
    )

    const [url, options] = fetchMock.mock.calls[0]
    expect(url.toString()).toMatch(/\/admin\/stats\?page=1$/)
    expect(options.headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer admin-token',
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body)).toEqual({ data: { totalOrders: 3 } })
  })

  it('forwards authenticated cart requests to the backend', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)
    const res = createResponse()

    await handler(
      {
        method: 'POST',
        query: { path: ['cart'] },
        headers: {
          authorization: 'Bearer customer-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ variantId: 'variant-1', quantity: 1 }),
      } as unknown as NextApiRequest,
      res
    )

    const [url, options] = fetchMock.mock.calls[0]
    expect(url.toString()).toMatch(/\/cart$/)
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer customer-token')
    expect(options.body).toBe(JSON.stringify({ variantId: 'variant-1', quantity: 1 }))
    expect(res.statusCode).toBe(200)
  })

  it('allows only the checkout order and payment endpoints', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { authorization_url: 'https://paystack.example/checkout' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)
    const res = createResponse()

    await handler(
      {
        method: 'POST',
        query: { path: ['orders', 'order-123', 'pay'] },
        headers: { authorization: 'Bearer customer-token' },
        body: JSON.stringify({ callbackUrl: 'https://www.tochiwears.com/checkout/complete' }),
      } as unknown as NextApiRequest,
      res
    )

    const [url, options] = fetchMock.mock.calls[0]
    expect(url.toString()).toMatch(/\/orders\/order-123\/pay$/)
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer customer-token')
    expect(res.statusCode).toBe(200)
  })

  it('does not proxy paths outside the admin API and current-user check', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const res = createResponse()

    await handler(
      {
        method: 'GET',
        query: { path: ['auth', 'login'] },
        headers: {},
      } as unknown as NextApiRequest,
      res
    )

    expect(res.statusCode).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('requires a bearer token before proxying admin requests', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const res = createResponse()

    await handler(
      {
        method: 'GET',
        query: { path: ['admin', 'stats'] },
        headers: {},
      } as unknown as NextApiRequest,
      res
    )

    expect(res.statusCode).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
