import { serve } from '@hono/node-server'
import { access } from 'node:fs/promises'
import { isIP } from 'node:net'
import { app } from './app'
import { createPool, databaseUrl } from './database'
import { resendTransport } from './mail'
import { verifyMigrations } from './migrations'
import type { Bindings } from './types'

async function start() {
  const env = process.env
  const railway = !!env.RAILWAY_ENVIRONMENT_NAME
  const origin = new URL(env.SEYLUNO_ORIGIN ?? '')
  const loopback = ['127.0.0.1', 'localhost'].includes(origin.hostname)
  if (
    env.SEYLUNO_ORIGIN !== origin.origin ||
    !(origin.protocol === 'https:' || (!railway && loopback && origin.protocol === 'http:'))
  )
    throw new Error('Set SEYLUNO_ORIGIN to the exact public HTTPS origin or local HTTP loopback origin.')
  const port = Number(env.PORT ?? '8787')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.')
  const hostname = env.HOST ?? (railway ? '0.0.0.0' : '127.0.0.1')
  await access('dist/index.html')
  const db = createPool(databaseUrl(env))
  try {
    await verifyMigrations(db)
  } catch (error) {
    await db.end()
    throw error
  }
  const runtime: Bindings = { ...env, DB: db, ACCOUNT_EMAIL: resendTransport(env.RESEND_API_KEY) }
  const server = serve(
    {
      hostname,
      port,
      fetch(request, { incoming }) {
        const forwarded =
          railway && request.headers.has('x-railway-edge') ? request.headers.get('x-real-ip') : null
        const address = forwarded && isIP(forwarded) ? forwarded : (incoming.socket.remoteAddress ?? '')
        const clientIp = address.replace(/^::ffff:/u, '')
        return app.fetch(request, { runtime, clientIp: isIP(clientIp) ? clientIp : '0.0.0.0' })
      },
    },
    () => console.log(`Seyluno listening on port ${port}.`),
  )
  server.once('error', () => {
    console.error('Could not start the HTTP listener.')
    process.exitCode = 1
    void db.end()
  })
  const shutdown = () => {
    const deadline = setTimeout(() => process.exit(1), 25_000)
    deadline.unref()
    server.close(() => {
      void db.end().finally(() => clearTimeout(deadline))
    })
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}

try {
  await start()
} catch (error) {
  console.error(
    'Seyluno startup failed. Check the origin, built assets, database and migration status.',
    error instanceof Error && 'code' in error ? error.code : '',
  )
  process.exitCode = 1
}
