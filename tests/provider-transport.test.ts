import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  provider,
  reserveCall,
  TutorQuotaReached,
  TutorUnavailable,
  tutorEnabled,
} from '../worker/tutor'
import type { Bindings } from '../worker/types'

const endpoint = 'https://provider.example/v1/chat/completions'
const schema = z.strictObject({ reply: z.string().max(20) })
const response = (reply: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })
const day = () => new Date().toISOString().slice(0, 10)
let db: DatabaseSync
let env: Bindings

beforeEach(() => {
  db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../migrations/0001_accounts.sql', import.meta.url), 'utf8'))
  db.exec(
    "INSERT INTO user(id, name, email, createdAt, updatedAt) VALUES ('fixture', 'Test', 'tutor@example.test', '', '')",
  )
  const binding = {
    prepare: (sql: string) => ({
      bind: (...values: SQLInputValue[]) => ({
        first: async () => db.prepare(sql).get(...values) ?? null,
      }),
    }),
  } as unknown as Bindings['DB']
  env = {
    DB: binding,
    TUTOR_ENDPOINT: endpoint,
    TUTOR_MODEL: 'fixture-model',
    TUTOR_API_KEY: 'fixture-only-key',
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  db.close()
})

const used = () =>
  db.prepare("SELECT calls FROM tutor_usage WHERE user_id = 'fixture'").get()?.calls ?? 0

describe('provider transport and quota', () => {
  it('sends a bounded structured request and counts both attempts when a 503 is retried', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(response({ reply: 'Try again.' }))
    vi.stubGlobal('fetch', send)
    await expect(
      provider(env, 'fixture')('Coach English.', { text: 'My draft.' }, schema),
    ).resolves.toEqual({ reply: 'Try again.' })
    expect(send).toHaveBeenCalledTimes(2)
    const [url, request] = send.mock.calls[0]
    expect(url).toBe(endpoint)
    expect(request).toMatchObject({
      method: 'POST',
      redirect: 'error',
      headers: { authorization: 'Bearer fixture-only-key' },
    })
    expect(request.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(request.body)).toMatchObject({
      model: 'fixture-model',
      max_completion_tokens: 650,
      response_format: {
        type: 'json_schema',
        json_schema: { strict: true, schema: { additionalProperties: false } },
      },
    })
    expect(used()).toBe(2)
  })

  it('blocks oversized input before contacting the provider or consuming quota', async () => {
    const send = vi.fn()
    vi.stubGlobal('fetch', send)
    await expect(
      provider(env, 'fixture')('Coach.', { text: '例'.repeat(3000) }, schema),
    ).rejects.toBeInstanceOf(TutorUnavailable)
    expect(send).not.toHaveBeenCalled()
    expect(used()).toBe(0)
  })

  it('rejects a too-large response and invalid structured output', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response('x'.repeat(32769)))
      .mockResolvedValueOnce(response({ reply: 42 }))
    vi.stubGlobal('fetch', send)
    await expect(provider(env, 'fixture')('Coach.', {}, schema)).rejects.toBeInstanceOf(TutorUnavailable)
    await expect(provider(env, 'fixture')('Coach.', {}, schema)).rejects.toThrow()
    expect(used()).toBe(2)
  })

  it('does not retry an upstream rate limit', async () => {
    const send = vi.fn().mockResolvedValue(new Response(null, { status: 429 }))
    vi.stubGlobal('fetch', send)
    await expect(provider(env, 'fixture')('Coach.', {}, schema)).rejects.toBeInstanceOf(TutorUnavailable)
    expect(send).toHaveBeenCalledTimes(1)
    expect(used()).toBe(1)
  })

  it('enforces the daily account limit before contacting the provider', async () => {
    for (let i = 0; i < 10; i++) await reserveCall(env.DB, 'fixture')
    const send = vi.fn()
    vi.stubGlobal('fetch', send)
    await expect(provider(env, 'fixture')('Coach.', {}, schema)).rejects.toBeInstanceOf(
      TutorQuotaReached,
    )
    expect(send).not.toHaveBeenCalled()
    expect(used()).toBe(10)
  })

  it('rolls back the account reservation when the project daily budget is exhausted', async () => {
    db.prepare('INSERT INTO tutor_budget(day, calls) VALUES (?, 199)').run(day())
    await reserveCall(env.DB, 'fixture')
    await expect(reserveCall(env.DB, 'fixture')).rejects.toBeInstanceOf(TutorQuotaReached)
    expect(used()).toBe(1)
    expect(db.prepare('SELECT calls FROM tutor_budget WHERE day = ?').get(day())?.calls).toBe(200)
  })

  it('requires complete HTTPS configuration without URL credentials', () => {
    expect(tutorEnabled(env)).toBe(true)
    expect(tutorEnabled({ ...env, TUTOR_API_KEY: ' ' })).toBe(false)
    expect(tutorEnabled({ ...env, TUTOR_ENDPOINT: 'https://user:pass@provider.example/v1' })).toBe(false)
    expect(tutorEnabled({ ...env, TUTOR_ENDPOINT: 'http://provider.example/v1' })).toBe(false)
  })
})
