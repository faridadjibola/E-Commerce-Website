import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, getProducts } from '../lib/api'

describe('API network errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('replaces browser fetch failures with a helpful store connection message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(getProducts()).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: 'We could not reach the store service. Please check your connection and try again.',
    } satisfies Partial<ApiError>)
  })

  it('preserves field validation errors returned by the backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({
          message: 'Validation failed',
          errors: [{ field: 'customerPhone', message: 'Phone is required' }],
        }),
      })
    )

    await expect(getProducts()).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Validation failed',
      errors: [{ field: 'customerPhone', message: 'Phone is required' }],
    } satisfies Partial<ApiError>)
  })
})
