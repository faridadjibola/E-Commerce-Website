import { describe, expect, it } from 'vitest'
import { parseBackendLoginResponse } from '../lib/authResponse'

describe('parseBackendLoginResponse', () => {
  it('reads the API response with a top-level token and data user', () => {
    expect(
      parseBackendLoginResponse({
        data: {
          userId: 'user-1',
          email: 'admin@example.com',
          role: 'admin',
          firstName: 'Admin',
          lastName: 'User',
          phone: '+2348012345678',
        },
        token: 'access-token',
      })
    ).toEqual({
      token: 'access-token',
      user: {
        userId: 'user-1',
        email: 'admin@example.com',
        role: 'admin',
        firstName: 'Admin',
        lastName: 'User',
        phone: '+2348012345678',
      },
    })
  })

  it('accepts the previous nested token and user response shape', () => {
    expect(
      parseBackendLoginResponse({
        data: {
          token: 'access-token',
          user: { userId: 'user-1', email: 'admin@example.com', role: 'admin' },
        },
      })
    ).toEqual({
      token: 'access-token',
      user: { userId: 'user-1', email: 'admin@example.com', role: 'admin' },
    })
  })

  it('rejects incomplete or invalid responses', () => {
    expect(parseBackendLoginResponse(null)).toBeNull()
    expect(parseBackendLoginResponse({ data: { userId: 'user-1' } })).toBeNull()
    expect(parseBackendLoginResponse({ token: 'access-token', data: {} })).toBeNull()
  })
})
