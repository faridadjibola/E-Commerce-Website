import type { NextApiRequest, NextApiResponse } from 'next'
import { BACKEND_BASE_URL } from '../../../lib/backendConfig'

const allowedMethods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store')

  if (!req.method || !allowedMethods.has(req.method)) {
    res.setHeader('Allow', 'GET,POST,PUT,PATCH,DELETE')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const path = Array.isArray(req.query.path) ? req.query.path : []
  const isCheckoutOrderPath =
    path[0] === 'orders' &&
    ((path.length === 1 && req.method === 'POST') ||
      (path.length === 2 && req.method === 'GET') ||
      (path.length === 3 && path[2] === 'pay' && req.method === 'POST'))
  const isAllowedPath =
    path[0] === 'admin' ||
    (path.length === 2 && path[0] === 'auth' && path[1] === 'me') ||
    (path[0] === 'cart' && path.length >= 1 && path.length <= 2) ||
    isCheckoutOrderPath
  if (!isAllowedPath) return res.status(404).json({ error: 'Not found' })

  const authorization = req.headers.authorization
  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const target = new URL(`${BACKEND_BASE_URL}/${path.map(encodeURIComponent).join('/')}`)
  for (const [key, value] of Object.entries(req.query)) {
    if (key === 'path' || value === undefined) continue
    for (const item of Array.isArray(value) ? value : [value]) {
      target.searchParams.append(key, item)
    }
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  const contentType = req.headers['content-type']
  headers.Authorization = authorization
  if (contentType) headers['Content-Type'] = contentType

  try {
    const response = await fetch(target, {
      method: req.method,
      headers,
      ...(req.body !== undefined && !['GET', 'HEAD'].includes(req.method)
        ? { body: typeof req.body === 'string' ? req.body : JSON.stringify(req.body) }
        : {}),
    })

    const responseContentType = response.headers.get('content-type')
    if (responseContentType) res.setHeader('Content-Type', responseContentType)
    if (response.status === 204) return res.status(204).end()

    const body = await response.text()
    return res.status(response.status).end(body)
  } catch (error) {
    console.error('Backend proxy request failed.', error)
    return res.status(502).json({ error: 'The store service is temporarily unavailable.' })
  }
}
