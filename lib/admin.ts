export type UserRole = 'user' | 'customer' | 'admin' | 'super_admin'

export function normalizeRole(role?: string | null): UserRole {
  const normalized = (role || '').trim().toLowerCase()
  if (normalized === 'super_admin') return 'super_admin'
  if (normalized === 'admin') return 'admin'
  if (normalized === 'customer') return 'customer'
  return 'user'
}

export function isAdminRole(role?: string | null): boolean {
  const normalized = normalizeRole(role)
  return normalized === 'admin' || normalized === 'super_admin'
}

export function isAdminEmail(email?: string | null) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail || !email) return false
  return email.trim().toLowerCase() === adminEmail
}

export function isAdminUser(user?: { email?: string | null; role?: string | null }) {
  if (!user) return false
  return isAdminRole(user.role) || isAdminEmail(user.email)
}
