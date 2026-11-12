import { Hono } from 'hono'
import { z } from 'zod'
import { authFor } from './auth'
import { accountRecipientAllowed } from './mail'
import type { WorkerEnv } from './types'

const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())
const password = z.string().min(12).max(128)
const signup = z.strictObject({ name: z.string().trim().min(1).max(60), email })
const requestLink = z.strictObject({ email })
const newPassword = z.strictObject({
  newPassword: password,
  token: z.string().regex(/^[a-zA-Z0-9]{24}$/u),
})
const deletion = z.strictObject({ password })
const login = z.strictObject({ email, password: z.string().min(1).max(128) })

export function authRequest(request: Request, path: string, body: object, registration = false) {
  const headers = new Headers(request.headers)
  headers.delete('content-length')
  headers.delete('x-seyluno-mail-purpose')
  if (registration) headers.set('x-seyluno-mail-purpose', 'register')
  const url = new URL(`/api/auth/${path}`, request.url)
  return new Request(url, { method: 'POST', headers, body: JSON.stringify(body) })
}

export const accounts = new Hono<WorkerEnv>()
accounts.post('/*', async (c) => {
  const path = c.req.path.slice('/api/auth/'.length)
  const auth = authFor(c.env)
  if (!auth) return c.json({ error: 'account_service_unavailable' }, 503)
  const body = await c.req.json().catch(() => null)
  const inputError = () => c.json({ error: 'invalid_account_request' }, 400)
  const linkRequested = () =>
    c.json({
      status: true,
      message: 'If this email exists in our system, check your email for the reset link',
    })
  if (path === 'sign-up/email') {
    const input = signup.safeParse(body)
    if (!input.success) return inputError()
    if (!accountRecipientAllowed(c.env, input.data.email)) return linkRequested()
    // The initial credential is server generated and never leaves the Worker.
    const placeholder = crypto.randomUUID() + crypto.randomUUID()
    const response = await auth.handler(
      authRequest(c.req.raw, path, { ...input.data, password: placeholder }),
    )
    if (!response.ok) return response
    return auth.handler(
      authRequest(c.req.raw, 'request-password-reset', { email: input.data.email }, true),
    )
  }
  if (path === 'request-password-reset') {
    const input = requestLink.safeParse(body)
    if (!input.success) return inputError()
    if (!accountRecipientAllowed(c.env, input.data.email)) return linkRequested()
    return auth.handler(authRequest(c.req.raw, path, input.data))
  }
  if (path === 'reset-password') {
    const input = newPassword.safeParse(body)
    return input.success ? await auth.handler(authRequest(c.req.raw, path, input.data)) : inputError()
  }
  if (path === 'sign-in/email') {
    const input = login.safeParse(body)
    return input.success ? await auth.handler(authRequest(c.req.raw, path, input.data)) : inputError()
  }
  if (path === 'delete-user' || path === 'sign-out') {
    const session = await auth.api.getSession({
      headers: c.req.raw.headers,
      query: { disableRefresh: true },
    })
    if (!session?.user.emailVerified) return c.json({ error: 'sign_in_required' }, 401)
    if (c.req.header('x-seyluno-account') !== session.user.id)
      return c.json({ error: 'account_changed' }, 409)
    if (path === 'sign-out') return auth.handler(authRequest(c.req.raw, path, {}))
    const input = deletion.safeParse(body)
    return input.success ? await auth.handler(authRequest(c.req.raw, path, input.data)) : inputError()
  }
  return c.json({ error: 'not_found' }, 404)
})
