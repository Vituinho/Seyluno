import { Hono } from 'hono'
import { z } from 'zod'
import { authFor, clientIpHeader } from './auth'
import { accountRecipientAllowed } from './mail'
import type { AppEnv } from './types'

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

export const accounts = new Hono<AppEnv>()
accounts.post('/*', async (c) => {
  const path = c.req.path.slice('/api/auth/'.length)
  const auth = authFor(c.env.runtime)
  if (!auth) return c.json({ error: 'account_service_unavailable' }, 503)
  const forward = (endpoint: string, data: object, registration = false) => {
    const headers = new Headers(c.req.raw.headers)
    headers.delete('content-length')
    headers.delete('x-seyluno-mail-purpose')
    headers.set(clientIpHeader, c.env.clientIp)
    if (registration) headers.set('x-seyluno-mail-purpose', 'register')
    const url = new URL(`/api/auth/${endpoint}`, c.env.runtime.SEYLUNO_ORIGIN)
    return auth.handler(new Request(url, { method: 'POST', headers, body: JSON.stringify(data) }))
  }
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
    if (!accountRecipientAllowed(c.env.runtime, input.data.email)) return linkRequested()
    // The initial credential is generated on the server and discarded after registration.
    const placeholder = crypto.randomUUID() + crypto.randomUUID()
    const response = await forward(path, { ...input.data, password: placeholder })
    if (!response.ok) return response
    return forward('request-password-reset', { email: input.data.email }, true)
  }
  if (path === 'request-password-reset') {
    const input = requestLink.safeParse(body)
    if (!input.success) return inputError()
    if (!accountRecipientAllowed(c.env.runtime, input.data.email)) return linkRequested()
    return forward(path, input.data)
  }
  if (path === 'reset-password') {
    const input = newPassword.safeParse(body)
    return input.success ? await forward(path, input.data) : inputError()
  }
  if (path === 'sign-in/email') {
    const input = login.safeParse(body)
    return input.success ? await forward(path, input.data) : inputError()
  }
  if (path === 'delete-user' || path === 'sign-out') {
    const session = await auth.api.getSession({
      headers: c.req.raw.headers,
      query: { disableRefresh: true },
    })
    if (!session?.user.emailVerified) return c.json({ error: 'sign_in_required' }, 401)
    if (c.req.header('x-seyluno-account') !== session.user.id)
      return c.json({ error: 'account_changed' }, 409)
    if (path === 'sign-out') return forward(path, {})
    const input = deletion.safeParse(body)
    return input.success ? await forward(path, input.data) : inputError()
  }
  return c.json({ error: 'not_found' }, 404)
})
