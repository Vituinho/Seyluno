import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, type APIRequestContext } from '@playwright/test'

export const samplePassword = 'Local-test-password-28'
export const testEmail = () => `${randomUUID()}@example.test`

export function openTestDatabase(readOnly = true) {
  const state = process.env.SEYLUNO_TEST_STATE
  if (!state) throw new Error('Expected an isolated Worker test database')
  const folder = join(state, 'v3', 'd1', 'miniflare-D1DatabaseObject')
  const files = readdirSync(folder).filter(
    (name) => name.endsWith('.sqlite') && name !== 'metadata.sqlite',
  )
  expect(files).toHaveLength(1)
  const db = new DatabaseSync(join(folder, files[0]), { readOnly })
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON')
  return db
}

export function accountLink(email: string, purpose: 'activate' | 'recover') {
  const db = openTestDatabase()
  try {
    const row = db
      .prepare(
        'SELECT url FROM local_account_mail WHERE recipient = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1',
      )
      .get(email, purpose)
    if (!row) throw new Error('Expected a message in the local test outbox')
    return String(row.url)
  } finally {
    db.close()
  }
}

export async function createAccount(api: APIRequestContext, name: string, email = testEmail()) {
  expect((await api.post('/api/auth/sign-up/email', { data: { name, email } })).status()).toBe(200)
  const token = new URL(accountLink(email, 'activate')).hash.split('/').at(-1)
  expect(
    (await api.post('/api/auth/reset-password', { data: { token, newPassword: samplePassword } })).ok(),
  ).toBe(true)
  expect(
    (await api.post('/api/auth/sign-in/email', { data: { email, password: samplePassword } })).ok(),
  ).toBe(true)
  const { user } = await (await api.get('/api/session')).json()
  expect(user?.email).toBe(email)
  return { email, headers: { 'X-Seyluno-Account': user.id as string } }
}
