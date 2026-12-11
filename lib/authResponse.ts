export type BackendAuthUser = {
  userId: string
  email?: string | null
  role?: string | null
  firstName?: string | null
  lastName?: string | null
  phone?: string | null
}

export type BackendLoginResponse = {
  token: string
  user: BackendAuthUser
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

export function parseBackendLoginResponse(value: unknown): BackendLoginResponse | null {
  const response = asRecord(value)
  if (!response) return null

  const data = asRecord(response.data) || response
  const user = asRecord(data.user) || data
  const token = typeof response.token === 'string' ? response.token : data.token

  if (typeof token !== 'string' || !token || typeof user.userId !== 'string' || !user.userId) {
    return null
  }

  return {
    token,
    user: {
      userId: user.userId,
      ...(typeof user.email === 'string' || user.email === null ? { email: user.email } : {}),
      ...(typeof user.role === 'string' || user.role === null ? { role: user.role } : {}),
      ...(typeof user.firstName === 'string' || user.firstName === null
        ? { firstName: user.firstName }
        : {}),
      ...(typeof user.lastName === 'string' || user.lastName === null
        ? { lastName: user.lastName }
        : {}),
      ...(typeof user.phone === 'string' || user.phone === null ? { phone: user.phone } : {}),
    },
  }
}
