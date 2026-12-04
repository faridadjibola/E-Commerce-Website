import type { NextApiRequest, NextApiResponse } from 'next'
import { ApiError, getProduct, getProducts } from '../../lib/api'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { slug } = req.query
  try {
    if (slug) {
      const product = await getProduct(String(slug))
      return res.status(200).json(product)
    }

    return res.status(200).json(await getProducts())
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return res.status(404).json({ error: 'Product not found.' })
    }
    console.error('Unable to fetch products from the backend.', error)
    return res.status(502).json({ error: 'The product catalog is temporarily unavailable.' })
  }
}
