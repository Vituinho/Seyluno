import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { provider, TutorQuotaReached, TutorUnavailable, tutorEnabled } from '../server/tutor'
import type { Bindings } from '../server/types'

const endpoint = 'https://provider.example/v1/chat/completions'
const schema = z.strictObject({ reply: z.string().max(20) })
const response = (reply: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })
let reserve: ReturnType<typeof vi.fn>
let env: Bindings

beforeEach(() => {
  reserve = vi.fn().mockResolvedValue({ rowCount: 1 })
  env = {
    DB: { query: reserve } as unknown as Bindings['DB'],
    TUTOR_ENDPOINT: endpoint,
    TUTOR_MODEL: 'fixture-model',
    TUTOR_API_KEY: 'fixture-only-key',
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const used = () => reserve.mock.calls.length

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

  it('stops before contacting the provider when a reservation is denied', async () => {
    reserve.mockResolvedValueOnce({ rowCount: 0 })
    const send = vi.fn()
    vi.stubGlobal('fetch', send)
    await expect(provider(env, 'fixture')('Coach.', {}, schema)).rejects.toBeInstanceOf(
      TutorQuotaReached,
    )
    expect(send).not.toHaveBeenCalled()
    expect(used()).toBe(1)
  })

  it('requires complete HTTPS configuration without URL credentials', () => {
    expect(tutorEnabled(env)).toBe(true)
    expect(tutorEnabled({ ...env, TUTOR_API_KEY: ' ' })).toBe(false)
    expect(tutorEnabled({ ...env, TUTOR_ENDPOINT: 'https://user:pass@provider.example/v1' })).toBe(false)
    expect(tutorEnabled({ ...env, TUTOR_ENDPOINT: 'http://provider.example/v1' })).toBe(false)
  })
})
