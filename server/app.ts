import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { api } from './index'
import type { AppEnv } from './types'

const csp =
  "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; img-src 'self'; font-src 'self'; style-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self'"

export const app = new Hono<AppEnv>()
app.use('*', async (c, next) => {
  c.header('Content-Security-Policy', csp)
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('X-Frame-Options', 'DENY')
  c.header('Referrer-Policy', 'no-referrer')
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (c.req.path === '/sw.js' || c.req.path === '/' || c.req.path === '/index.html')
    c.header('Cache-Control', 'no-cache')
  if (c.env.runtime.SEYLUNO_ORIGIN?.startsWith('https:'))
    c.header('Strict-Transport-Security', 'max-age=31536000')
  await next()
})

app.get('/healthz', async (c) => {
  c.header('Cache-Control', 'no-store')
  try {
    await c.env.runtime.DB.query('SELECT 1')
    return c.json({ status: 'ok' })
  } catch {
    return c.json({ status: 'unavailable' }, 503)
  }
})
app.all('/api', (c) => c.json({ error: 'not_found' }, 404, { 'Cache-Control': 'no-store' }))
app.all('/api/*', (c) => api.fetch(c.req.raw, c.env))
app.get('/_headers', (c) => c.notFound())
app.get('*', serveStatic({ root: './dist' }))
app.get('*', async (c, next) => {
  if (c.req.path.split('/').at(-1)?.includes('.') || !c.req.header('accept')?.includes('text/html'))
    return c.notFound()
  c.header('Cache-Control', 'no-cache')
  return serveStatic({ path: './dist/index.html' })(c, next)
})
