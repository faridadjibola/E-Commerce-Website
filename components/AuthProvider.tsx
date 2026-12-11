import { createContext, ReactNode, useContext } from 'react'
import { signOut, useSession } from 'next-auth/react'
import { loginUser, logoutBackend } from '../lib/api'

type AuthResult = { ok: boolean; error?: string }
type AuthContextValue = {
  user: {
    id?: string
    name?: string | null
    email?: string | null
    role?: string
    firstName?: string | null
    lastName?: string | null
    phone?: string | null
  } | null
  loading: boolean
  login: (email: string, password: string, rememberMe?: boolean) => Promise<AuthResult>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession()

  async function login(email: string, password: string, rememberMe = false): Promise<AuthResult> {
    return loginUser(email, password, rememberMe)
  }

  async function logout() {
    await logoutBackend((session as any)?.backendToken)
    await signOut({ callbackUrl: '/' })
  }

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, loading: status === 'loading', login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}