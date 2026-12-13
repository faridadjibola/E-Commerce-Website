export const BACKEND_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE || 'https://tochiwears-backend.onrender.com'
).replace(/\/+$/, '')

export const BACKEND_HEALTH_URL = `${BACKEND_BASE_URL}/health`
