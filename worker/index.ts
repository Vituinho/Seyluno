import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import { conversationInput } from '../src/domain/conversation'
import { authFor } from './auth'
import { battles } from './battle'
import { patchSchema, readJournal, writeJournal } from './journal'
import {
  continueConversation,
  evaluateRetry,
  evaluateWriting,
  initialInput,
  provider,
  retryInput,
  TutorQuotaReached,
  tutorEnabled,
} from './tutor'
import type { Bindings, WorkerEnv } from './types'

export const api = new Hono<WorkerEnv>()
api.use('/api/*', secureHeaders())
api.use('/api/*', async (c, next) => {
  c.header('Cache-Control', 'no-store')
  if (['POST', 'PATCH', 'DELETE'].includes(c.req.method)) {
    if (!c.env.SEYLUNO_ORIGIN || c.req.header('Origin') !== c.env.SEYLUNO_ORIGIN) {
      return c.json({ error: 'origin_required' }, 403)
    }
    if (c.req.header('Content-Type')?.split(';')[0]?.trim() !== 'application/json') {
      return c.json({ error: 'json_required' }, 415)
    }
  }
  await next()
})
api.use(
  '/api/*',
  bodyLimit({ maxSize: 196_608, onError: (c) => c.json({ error: 'body_too_large' }, 413) }),
)

const authPaths = new Set(['sign-up/email', 'sign-in/email', 'sign-out', 'delete-user'])
const signUpSchema = z.strictObject({
  name: z.string().trim().min(1).max(60),
  email: z.email().max(254),
  password: z.string().min(12).max(128),
})
api.post('/api/auth/*', async (c) => {
  const path = c.req.path.slice('/api/auth/'.length)
  if (!authPaths.has(path)) return c.json({ error: 'not_found' }, 404)
  const auth = authFor(c.env)
  if (!auth) return c.json({ error: 'account_service_unavailable' }, 503)
  if (path === 'sign-up/email') {
    const input = signUpSchema.safeParse(
      await c.req.raw
        .clone()
        .json()
        .catch(() => null),
    )
    if (!input.success) return c.json({ error: 'invalid_registration' }, 400)
  }
  return auth.handler(c.req.raw)
})

api.get('/api/session', async (c) => {
  const auth = authFor(c.env)
  const session =
    c.req.header('Cookie') && auth
      ? await auth.api.getSession({ headers: c.req.raw.headers, query: { disableRefresh: true } })
      : null
  if (!session) return c.json({ enabled: !!auth, ai: false, user: null, journal: null })
  const { id, name, email } = session.user
  return c.json({
    enabled: true,
    ai: tutorEnabled(c.env),
    user: { id, name, email },
    journal: await readJournal(c.env.DB, id),
  })
})

const privateApi = new Hono<WorkerEnv>()
privateApi.use('*', async (c, next) => {
  const auth = authFor(c.env)
  if (!auth) return c.json({ error: 'account_service_unavailable' }, 503)
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
    query: { disableRefresh: true },
  })
  if (!session) return c.json({ error: 'sign_in_required' }, 401)
  const { id, name, email } = session.user
  c.set('user', { id, name, email })
  await next()
})
privateApi.use('/journal', async (c, next) => {
  if (c.req.header('x-seyluno-account') !== c.var.user.id)
    return c.json({ error: 'account_changed' }, 409)
  await next()
})
privateApi.use('/tutor/*', async (c, next) => {
  if (c.req.header('x-seyluno-account') !== c.var.user.id)
    return c.json({ error: 'account_changed' }, 409)
  await next()
})
privateApi.patch('/journal', async (c) => {
  const input = patchSchema.safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_journal' }, 400)
  try {
    await writeJournal(c.env.DB, c.var.user.id, input.data)
  } catch (error) {
    if (error instanceof Error && error.message.includes('event_count <= 12000'))
      return c.json({ error: 'journal_full' }, 409)
    throw error
  }
  return c.json({ saved: true })
})
privateApi.post('/tutor/feedback', async (c) => {
  const input = initialInput.safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_submission' }, 400)
  try {
    return c.json(await evaluateWriting(input.data, provider(c.env, c.var.user.id)))
  } catch (error) {
    if (error instanceof TutorQuotaReached) return c.json({ error: 'tutor_quota_reached' }, 429)
    return c.json({ error: 'tutor_unavailable' }, 503)
  }
})
privateApi.post('/tutor/verify', async (c) => {
  const input = retryInput.safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_submission' }, 400)
  try {
    return c.json(await evaluateRetry(input.data, provider(c.env, c.var.user.id)))
  } catch (error) {
    if (error instanceof TutorQuotaReached) return c.json({ error: 'tutor_quota_reached' }, 429)
    return c.json({ error: 'tutor_unavailable' }, 503)
  }
})
privateApi.post('/tutor/conversation', async (c) => {
  const input = conversationInput.safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_submission' }, 400)
  try {
    return c.json(await continueConversation(input.data, provider(c.env, c.var.user.id)))
  } catch (error) {
    if (error instanceof TutorQuotaReached) return c.json({ error: 'tutor_quota_reached' }, 429)
    return c.json({ error: 'tutor_unavailable' }, 503)
  }
})
privateApi.route('/battles', battles)
api.route('/api', privateApi)
api.notFound((c) => c.json({ error: 'not_found' }, 404))
api.onError((_error, c) => c.json({ error: 'service_unavailable' }, 503))

export default {
  fetch: api.fetch,
  async scheduled(_event: unknown, env: Bindings) {
    const now = Date.now()
    const old = new Date(now - 30 * 86_400_000).toISOString().slice(0, 10)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM battle_room WHERE expires_at <= ?').bind(now),
      env.DB.prepare('DELETE FROM tutor_usage WHERE day < ?').bind(old),
      env.DB.prepare('DELETE FROM tutor_budget WHERE day < ?').bind(old),
      env.DB.prepare('DELETE FROM rateLimit WHERE lastRequest < ?').bind(now - 86_400_000),
      env.DB.prepare('DELETE FROM session WHERE expiresAt < ?').bind(new Date(now).toISOString()),
    ])
  },
}
