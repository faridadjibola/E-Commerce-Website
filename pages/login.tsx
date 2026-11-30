import { useEffect } from 'react'
import { useRouter } from 'next/router'

export default function Login() {
  const router = useRouter()

  useEffect(() => {
    if (!router.isReady) return
    router.replace({ pathname: '/auth/signin', query: router.query })
  }, [router, router.isReady])

  return <div className="flex items-center justify-center min-h-screen">Redirecting...</div>
}
