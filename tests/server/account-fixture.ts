import { randomUUID } from 'node:crypto'
import { expect, test as base, type APIRequestContext } from '@playwright/test'
import { createPool } from '../../server/database'

export const samplePassword = 'Local-test-password-28'
export const testEmail = () => `${randomUUID()}@example.test`

export function openTestDatabase() {
  const schema = process.env.SEYLUNO_TEST_SCHEMA
  const url = new URL(process.env.SEYLUNO_TEST_DATABASE_URL ?? '')
  if (
    !schema ||
    !/^test_[a-f0-9]{20}$/u.test(schema) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.search ||
    url.hash
  )
    throw new Error('Expected an isolated local PostgreSQL test schema.')
  return createPool(url.href, { searchPath: schema })
}

export const test = base.extend<{ resetRateLimits: void }>({
  resetRateLimits: [
    async ({}, use) => {
      // Each serial case uses the same real loopback address.
      const db = openTestDatabase()
      try {
        await db.query('DELETE FROM "rateLimit"')
      } finally {
        await db.end()
      }
      await use()
    },
    { auto: true },
  ],
})

export async function accountLink(email: string, purpose: 'activate' | 'recover') {
  const db = openTestDatabase()
  try {
    const {
      rows: [row],
    } = await db.query<{ url: string }>(
      'SELECT url FROM local_account_mail WHERE recipient = $1 AND purpose = $2 ORDER BY created_at DESC LIMIT 1',
      [email, purpose],
    )
    if (!row) throw new Error('Expected a message in the local test outbox')
    return row.url
  } finally {
    await db.end()
  }
}

export async function createAccount(api: APIRequestContext, name: string, email = testEmail()) {
  expect((await api.post('/api/auth/sign-up/email', { data: { name, email } })).status()).toBe(200)
  const token = new URL(await accountLink(email, 'activate')).hash.split('/').at(-1)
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
