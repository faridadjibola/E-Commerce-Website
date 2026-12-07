import { getSession } from 'next-auth/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminApi } from '../lib/adminApi'

vi.mock('next-auth/react', () => ({
  getSession: vi.fn(),
}))

describe('admin delivery fees API', () => {
  beforeEach(() => {
    vi.mocked(getSession).mockReset()
  })

  it('loads the state fees and zone IDs from the admin endpoint', async () => {
    const data = {
      states: [{ state: 'Ogun', feeKobo: 400000 }],
      zones: [{ id: 'outside-lagos', name: 'Outside Lagos', feeKobo: 400000 }],
    }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await expect(adminApi.getDeliveryFees('admin-token')).resolves.toEqual(data)
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/admin\/delivery-fees$/),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('saves state fees and zone fees in kobo using their respective methods', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: {} }),
    })
    vi.stubGlobal('fetch', fetchMock)

    try {
      await adminApi.updateDeliveryFee('Ogun', 350000, 'admin-token')
      await adminApi.updateDeliveryZoneFee('outside-lagos', 450000, 'admin-token')

      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        expect.stringMatching(/\/admin\/delivery-fees\/Ogun$/),
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ feeKobo: 350000 }),
        })
      )
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        expect.stringMatching(/\/admin\/delivery-zones\/outside-lagos$/),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ feeKobo: 450000 }),
        })
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
