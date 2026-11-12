import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import type { Pool } from 'pg'
import { transaction } from './database'

async function migrationFiles() {
  const folder = new URL('../migrations/postgres/', import.meta.url)
  const names = (await readdir(folder)).filter((name) => /^\d{4}_[a-z_]+\.sql$/u.test(name)).sort()
  if (!names.length) throw new Error('PostgreSQL migration files are missing.')
  return Promise.all(
    names.map(async (name) => {
      const sql = (await readFile(new URL(name, folder), 'utf8')).replaceAll('\r\n', '\n')
      return { name, sql, hash: createHash('sha256').update(sql).digest('hex') }
    }),
  )
}

async function pendingMigrations(
  client: Pick<Pool, 'query'>,
  files: Awaited<ReturnType<typeof migrationFiles>>,
  allowNewer = false,
) {
  const { rows } = await client.query<{ name: string; hash: string }>(
    'SELECT name, hash FROM seyluno_migration ORDER BY name',
  )
  for (const [index, applied] of rows.entries()) {
    if (allowNewer && index >= files.length) break
    if (applied.name !== files[index]?.name || applied.hash !== files[index].hash)
      throw new Error(`Migration history differs at ${applied.name}.`)
  }
  return files.slice(rows.length)
}

export async function migrate(db: Pool) {
  const files = await migrationFiles()
  return transaction(db, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(742401, 1)')
    await client.query(`
      CREATE TABLE IF NOT EXISTS seyluno_migration (
        name text PRIMARY KEY,
        hash text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `)
    const pending = await pendingMigrations(client, files)
    for (const { name, sql, hash } of pending) {
      await client.query(sql)
      await client.query('INSERT INTO seyluno_migration(name, hash) VALUES ($1, $2)', [name, hash])
    }
    return pending.map(({ name }) => name)
  })
}

export async function verifyMigrations(db: Pool) {
  const pending = await pendingMigrations(db, await migrationFiles(), true)
  if (pending.length) throw new Error('Apply pending PostgreSQL migrations before starting Seyluno.')
}
