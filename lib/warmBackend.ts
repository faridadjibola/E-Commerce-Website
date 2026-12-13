import { BACKEND_HEALTH_URL } from './backendConfig'

let warmupPromise: Promise<void> | undefined

export function warmBackend(): Promise<void> {
  if (warmupPromise) return warmupPromise
  warmupPromise = fetch(BACKEND_HEALTH_URL)
    .then((response) => {
      if (!response.ok) {
        console.warn(`Backend health check returned HTTP ${response.status}.`)
      }
    })
    .catch((error: unknown) => {
      console.warn('Backend health check failed.', error)
    })
  return warmupPromise
}
