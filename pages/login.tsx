import { useEffect } from 'react'
import { useRouter } from 'next/router'
import PageMeta from '../components/PageMeta'

export default function Login() {
  const router = useRouter()

  useEffect(() => {
    if (!router.isReady) return
    router.replace({ pathname: '/auth/signin', query: router.query })
  }, [router, router.isReady])

  return <div className="flex items-center justify-center min-h-screen"><PageMeta title="Sign In" description="Continue to the Tochiwears account sign-in page." canonicalPath="/login" noindex />Redirecting...</div>
}
