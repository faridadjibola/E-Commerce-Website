import { getSession } from 'next-auth/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminApi } from '../lib/adminApi'

vi.mock('next-auth/react', () => ({
  getSession: vi.fn(),
}))

describe('admin order delivery address API', () => {
  beforeEach(() => {
    vi.mocked(getSession).mockReset()
  })

  it('updates the order address using the admin bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { id: 'order-1', items: [] } }),
    })
    vi.stubGlobal('fetch', fetchMock)
    const payload = {
      deliveryAddress: '12 Market Road',
      deliveryCity: 'Lagos',
      deliveryState: 'Lagos',
      deliveryPostalCode: null,
    }

    try {
      await adminApi.updateOrderDeliveryAddress('order-1', payload, 'admin-token')

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/admin\/orders\/order-1\/delivery-address$/),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify(payload),
          headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
