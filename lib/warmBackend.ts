let warmupPromise: Promise<void> | undefined

export function warmBackend(): Promise<void> {
  if (warmupPromise) return warmupPromise
  warmupPromise = fetch('/api/health', { cache: 'no-store', keepalive: true })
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
