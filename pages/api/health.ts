import type { NextApiRequest, NextApiResponse } from 'next'
import { BACKEND_HEALTH_URL } from '../../lib/backendConfig'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const response = await fetch(BACKEND_HEALTH_URL, {
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) {
      console.error(`Backend health check returned HTTP ${response.status}.`)
      return res.status(503).json({ status: 'unavailable' })
    }

    return res.status(200).json({ status: 'ok' })
  } catch (error) {
    console.error('Backend health check failed.', error)
    return res.status(503).json({ status: 'unavailable' })
  }
}
