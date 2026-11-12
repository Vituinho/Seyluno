import { betterAuth } from 'better-auth'
import { accountLinkSeconds, accountMail } from './mail'
import type { Bindings } from './types'

const instances = new WeakMap<Bindings, ReturnType<typeof createAuth>>()
export const clientIpHeader = 'x-seyluno-client-ip'

export function authFor(env: Bindings) {
  if (!instances.has(env)) instances.set(env, createAuth(env))
  return instances.get(env) ?? null
}

function createAuth(env: Bindings) {
  if (!env.SEYLUNO_ORIGIN || !env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) return null
  let origin: URL
  try {
    origin = new URL(env.SEYLUNO_ORIGIN)
  } catch {
    return null
  }
  const local = origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)
  if (origin.protocol !== 'https:' && !local) return null
  if (env.SEYLUNO_ORIGIN !== origin.origin) return null
  const sendMail = accountMail(env, origin)
  if (!sendMail) return null
  return betterAuth({
    database: env.DB,
    baseURL: origin.origin,
    trustedOrigins: [origin.origin],
    secret: env.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: false,
      requireEmailVerification: true,
      resetPasswordTokenExpiresIn: accountLinkSeconds,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }, request) => {
        if (user.emailVerified && request?.headers.get('x-seyluno-mail-purpose') === 'register') return
        await sendMail(user.email, token, user.emailVerified)
      },
      onPasswordReset: async ({ user }) => {
        if (!user.emailVerified) {
          await env.DB.query('UPDATE "user" SET "emailVerified" = true WHERE id = $1 AND email = $2', [
            user.id,
            user.email,
          ])
        }
      },
    },
    emailVerification: { sendOnSignUp: false },
    verification: { storeIdentifier: 'hashed' },
    user: { deleteUser: { enabled: true } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 30,
      customRules: {
        '/sign-up/email': { window: 60, max: 4 },
        '/request-password-reset': { window: 60, max: 4 },
      },
    },
    logger: { disabled: true },
    advanced: {
      useSecureCookies: !local,
      ...(env.SEYLUNO_ENV === 'staging' ? { cookiePrefix: 'seyluno-staging' } : {}),
      ipAddress: { ipAddressHeaders: [clientIpHeader] },
    },
  })
}
