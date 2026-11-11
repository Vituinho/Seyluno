import { betterAuth } from 'better-auth'
import type { Bindings } from './types'

export function authFor(env: Bindings) {
  if (!env.SEYLUNO_ORIGIN || !env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) return null
  const origin = new URL(env.SEYLUNO_ORIGIN)
  const local = origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)
  if (origin.protocol !== 'https:' && !local) return null
  return betterAuth({
    database: env.DB,
    baseURL: origin.origin,
    trustedOrigins: [origin.origin],
    secret: env.BETTER_AUTH_SECRET,
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
    user: { deleteUser: { enabled: true } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 30 },
    advanced: { useSecureCookies: !local, ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
  })
}
