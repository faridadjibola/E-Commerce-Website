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
})
