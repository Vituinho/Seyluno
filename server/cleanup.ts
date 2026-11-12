import type { Pool } from 'pg'
import { transaction } from './database'

export async function cleanup(db: Pool, now = Date.now()) {
  const old = new Date(now - 30 * 86_400_000).toISOString().slice(0, 10)
  return transaction(db, async (client) => {
    const { rows } = await client.query<{ acquired: boolean }>(
      'SELECT pg_try_advisory_xact_lock(742401, 2) AS acquired',
    )
    if (!rows[0].acquired) return null
    const expired = new Date(now)
    const rooms = await client.query('DELETE FROM battle_room WHERE expires_at <= $1', [now])
    const usage = await client.query('DELETE FROM tutor_usage WHERE day < $1', [old])
    const budgets = await client.query('DELETE FROM tutor_budget WHERE day < $1', [old])
    const limits = await client.query('DELETE FROM "rateLimit" WHERE "lastRequest" < $1', [
      now - 86_400_000,
    ])
    const sessions = await client.query('DELETE FROM session WHERE "expiresAt" <= $1', [expired])
    const verifications = await client.query('DELETE FROM verification WHERE "expiresAt" <= $1', [
      expired,
    ])
    const outbox = await client.query('DELETE FROM local_account_mail WHERE expires_at <= $1', [now])
    return {
      rooms: rooms.rowCount,
      usage: usage.rowCount,
      budgets: budgets.rowCount,
      limits: limits.rowCount,
      sessions: sessions.rowCount,
      verifications: verifications.rowCount,
      outbox: outbox.rowCount,
    }
  })
}
