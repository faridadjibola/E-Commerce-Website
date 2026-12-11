import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { isAdminRole, normalizeRole } from '../../../lib/admin'
import { parseBackendLoginResponse } from '../../../lib/authResponse'
import { verifyUser } from '../../../lib/users'

const BACKEND_BASE = (process.env.NEXT_PUBLIC_API_BASE || 'https://tochiwears-backend.onrender.com').replace(/\/+$/, '')

export default NextAuth({
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        if (BACKEND_BASE) {
          const email = credentials.email.trim().toLowerCase()
          const res = await fetch(`${BACKEND_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: credentials.password }),
          }).catch(() => null)

          if (!res || !res.ok) return null
          const json = await res.json().catch(() => null)
          const login = parseBackendLoginResponse(json)
          if (!login) return null
          const { token, user: data } = login

          let firstName = data.firstName || ''
          let lastName = data.lastName || ''
          let phone = data.phone || ''
          try {
            const meRes = await fetch(`${BACKEND_BASE}/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
            })
            if (meRes.ok) {
              const meJson = await meRes.json().catch(() => null)
              const me = meJson?.data ?? meJson
              if (typeof me?.firstName === 'string') firstName = me.firstName
              if (typeof me?.lastName === 'string') lastName = me.lastName
              if (typeof me?.phone === 'string') phone = me.phone
            }
          } catch {
            // The login response already contains the saved profile fields.
          }

          const rawRole = String(data.role || 'customer').toLowerCase()
          const role = isAdminRole(rawRole) ? (rawRole === 'super_admin' ? 'super_admin' : 'admin') : 'customer'
          return {
            id: String(data.userId),
            email: String(data.email || email),
            name: [firstName, lastName].filter(Boolean).join(' ').trim() || String(data.email || email),
            firstName,
            lastName,
            phone,
            role,
            backendToken: String(token),
          } as any
        }

        const user = await verifyUser(credentials.email, credentials.password)
        if (user) return user
        return null
      },
    }),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const rawRole = normalizeRole((user as any).role)
        const role = isAdminRole(rawRole) ? (rawRole === 'super_admin' ? 'super_admin' : 'admin') : 'user'
        token.user = { ...(user as any), role }
        token.role = role
        token.isAdmin = isAdminRole(role)
        if ((user as any).backendToken) {
          token.backendToken = (user as any).backendToken
        }
      } else {
        const existingRole = normalizeRole((token as any).role || (token as any).user?.role)
        const role = isAdminRole(existingRole)
          ? (existingRole === 'super_admin' ? 'super_admin' : 'admin')
          : 'user'
        token.role = role
        token.isAdmin = isAdminRole(role)
      }
      return token
    },
    async session({ session, token }) {
      const role = String((token as any).role || (token as any).user?.role || 'user')
      const { backendToken: _hidden, ...safeUser } = ((token.user as any) || {})
      session.user = {
        ...(session.user as any),
        ...safeUser,
        role,
        isAdmin: !!token.isAdmin,
      }
      if ((token as any).backendToken) {
        ;(session as any).backendToken = (token as any).backendToken
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/signin',
  },
})
