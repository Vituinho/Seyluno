import { expect } from '@playwright/test'
import { randomBytes, randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import { cleanup } from '../../server/cleanup'
import { api } from '../../server/index'
import { migrate } from '../../server/migrations'
import { reserveCall, TutorQuotaReached } from '../../server/tutor'
import { openTestDatabase, samplePassword, test, testEmail } from './account-fixture'

async function learner(db: Pool) {
  const id = randomUUID()
  await db.query(
    'INSERT INTO "user"(id, name, email, "createdAt", "updatedAt") VALUES ($1, $2, $3, now(), now())',
    [id, 'PostgreSQL fixture', testEmail()],
  )
  return id
}

test('concurrent PostgreSQL reservations enforce the daily learner limit', async () => {
  const db = openTestDatabase()
  try {
    const id = await learner(db)
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => reserveCall(db, id)))
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(10)
    for (const result of results.filter((result) => result.status === 'rejected'))
      expect(result.reason).toBeInstanceOf(TutorQuotaReached)
    expect((await db.query('SELECT calls FROM tutor_usage WHERE user_id = $1', [id])).rows).toEqual([
      { calls: 10 },
    ])
  } finally {
    await db.end()
  }
})

test('a global quota race rolls back the losing learner reservation', async () => {
  const db = openTestDatabase()
  const day = new Date().toISOString().slice(0, 10)
  try {
    const ids = await Promise.all([learner(db), learner(db)])
    await db.query(
      'INSERT INTO tutor_budget(day, calls) VALUES ($1, 199) ON CONFLICT (day) DO UPDATE SET calls = 199',
      [day],
    )
    const results = await Promise.allSettled(ids.map((id) => reserveCall(db, id)))
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    for (const result of results.filter((result) => result.status === 'rejected'))
      expect(result.reason).toBeInstanceOf(TutorQuotaReached)
    expect(
      (await db.query('SELECT calls FROM tutor_usage WHERE user_id = ANY($1::text[])', [ids])).rows,
    ).toEqual([{ calls: 1 }])
    expect((await db.query('SELECT calls FROM tutor_budget WHERE day = $1', [day])).rows).toEqual([
      { calls: 200 },
    ])
  } finally {
    await db.end()
  }
})

test('migrations are repeatable and cleanup removes expired rows without removing active ones', async () => {
  const db = openTestDatabase()
  try {
    expect(await migrate(db)).toEqual([])
    const now = Date.now()
    const id = await learner(db)
    const recipient = testEmail()
    await db.query(
      `INSERT INTO local_account_mail(id, recipient, purpose, url, created_at, expires_at)
       VALUES ($1, $2, 'recover', 'http://localhost/', $3, $3),
              ($4, $2, 'recover', 'http://localhost/', $3, $5)`,
      [randomUUID(), recipient, now, randomUUID(), now + 60_000],
    )
    const code = randomBytes(8).toString('hex').toUpperCase()
    await db.query(
      'INSERT INTO battle_room(code, host_id, level, variant, expires_at) VALUES ($1, $2, $3, 0, $4)',
      [code, id, 'A1', now],
    )
    await db.query(
      'INSERT INTO battle_attempt(code, user_id, round, points, correct) VALUES ($1, $2, 0, 32, true)',
      [code, id],
    )
    const count = await cleanup(db, now)
    expect(count?.outbox).toBeGreaterThanOrEqual(1)
    expect(count?.rooms).toBeGreaterThanOrEqual(1)
    expect((await db.query('SELECT 1 FROM battle_attempt WHERE code = $1', [code])).rowCount).toBe(0)
    expect(
      (await db.query('SELECT 1 FROM local_account_mail WHERE recipient = $1', [recipient])).rowCount,
    ).toBe(1)
    expect(await cleanup(db, now)).toMatchObject({ rooms: 0, outbox: 0 })
  } finally {
    await db.end()
  }
})

test('HTTPS staging auth uses a secure host-only cookie and mails only approved test identities', async () => {
  const db = openTestDatabase()
  const email = testEmail()
  const origin = 'https://staging.example.test'
  const messages: string[] = []
  const env = {
    clientIp: '192.0.2.72',
    runtime: {
      DB: db,
      SEYLUNO_ENV: 'staging',
      SEYLUNO_ORIGIN: origin,
      BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
      SEYLUNO_MAIL_MODE: 'staging',
      SEYLUNO_MAIL_FROM: 'sender@example.test',
      SEYLUNO_TEST_EMAILS: email,
      ACCOUNT_EMAIL: {
        async send(message: { text: string }) {
          messages.push(message.text)
        },
      },
    },
  }
  const post = (route: string, data: object) =>
    api.request(
      origin + '/api/auth/' + route,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify(data),
      },
      env,
    )
  try {
    const denied = testEmail()
    expect((await post('sign-up/email', { name: 'Fixture', email: denied })).status).toBe(200)
    expect((await post('request-password-reset', { email: denied })).status).toBe(200)
    expect(messages).toHaveLength(0)
    expect((await db.query('SELECT id FROM "user" WHERE email = $1', [denied])).rowCount).toBe(0)
    expect((await post('sign-up/email', { name: 'Fixture', email })).status).toBe(200)
    expect(messages).toHaveLength(1)
    const token = messages[0].match(/#\/account\/activate\/([A-Za-z0-9]+)/u)?.[1]
    expect(token).toBeTruthy()
    expect((await post('reset-password', { token, newPassword: samplePassword })).ok).toBe(true)
    const login = await post('sign-in/email', { email, password: samplePassword })
    expect(login.ok).toBe(true)
    const cookie = login.headers
      .getSetCookie()
      .find((value) => value.includes('seyluno-staging.session_token'))
    expect(cookie).toMatch(/^__Secure-seyluno-staging\.session_token=/u)
    expect(cookie).toMatch(/; Secure\b/u)
    expect(cookie).toMatch(/; HttpOnly\b/u)
    expect(cookie).not.toMatch(/; Domain=/iu)
    const session = await api.request(
      origin + '/api/session',
      {
        headers: { Cookie: cookie!.split(';')[0] },
      },
      env,
    )
    expect(await session.json()).toMatchObject({ user: { email } })
  } finally {
    await db.end()
  }
})
