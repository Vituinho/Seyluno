import { expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import {
  journalEventLimit,
  journalPageBytes,
  journalPagePath,
  journalPageRows,
  type JournalPage,
} from '../../src/domain/journal-page'
import { createAccount, openTestDatabase, test } from './account-fixture'

test('a near-capacity journal uses bounded pages and detects an intervening backdated write', async ({
  playwright,
  baseURL,
}) => {
  const client = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL! },
  })
  try {
    const { headers } = await createAccount(client, 'Large journal fixture')
    const userId = headers['X-Seyluno-Account']
    const db = openTestDatabase()
    const at = Date.now() - 100_000
    let storedBytes = 0
    try {
      const ids: string[] = []
      const times: number[] = []
      const payloads: string[] = []
      for (let i = 0; i < journalEventLimit - 1; i++) {
        const id = randomUUID()
        const atEvent = at + Math.floor(i / 3)
        const payload =
          i < 150
            ? {
                kind: 'conversation',
                id,
                at: atEvent,
                thread: id,
                mode: 'guided',
                scenario: 'cafe',
                turn: { learner: '例'.repeat(1200), coach: 'é'.repeat(1000) },
              }
            : {
                kind: 'word',
                id,
                at: atEvent,
                skill: 'v:usual',
                source: 'classic',
                result: 'correct',
                points: 32,
              }
        const serialized = JSON.stringify(payload)
        storedBytes += Buffer.byteLength(serialized)
        ids.push(id)
        times.push(atEvent)
        payloads.push(serialized)
      }
      await db.query(
        `INSERT INTO learning_event(user_id, id, created_at, payload)
         SELECT $1, id, created_at, payload
         FROM unnest($2::uuid[], $3::bigint[], $4::text[]) AS event(id, created_at, payload)`,
        [userId, ids, times, payloads],
      )
      await db.query('ANALYZE learning_event')
      const plan = await db.query(
        `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
         SELECT id, created_at, payload, octet_length(payload)
         FROM learning_event WHERE user_id = $1 AND (created_at, id) > ($2, $3)
         ORDER BY created_at, id LIMIT $4`,
        [userId, times[6000], ids[6000], journalPageRows + 1],
      )
      const index = plan.rows[0]['QUERY PLAN'][0].Plan.Plans[0]
      expect(index['Index Name']).toBe('learning_event_order')
      expect(index['Actual Rows']).toBe(journalPageRows + 1)
    } finally {
      await db.end()
    }

    const session = await client.get('/api/session')
    const sessionText = await session.text()
    expect(session.ok()).toBe(true)
    expect(JSON.parse(sessionText)).toMatchObject({ user: { id: userId } })
    expect(JSON.parse(sessionText)).not.toHaveProperty('journal')
    expect(Buffer.byteLength(sessionText)).toBeLessThan(1024)

    const firstResponse = await client.get('/api/journal', { headers })
    const firstText = await firstResponse.text()
    expect(firstResponse.ok()).toBe(true)
    expect(firstResponse.headers()['cache-control']).toBe('no-store')
    const first: JournalPage = JSON.parse(firstText)
    expect(first.preferences?.locale).toBe('en')
    expect(first.events.length).toBeGreaterThan(0)
    expect(first.events.length).toBeLessThan(journalPageRows)
    expect(Buffer.byteLength(firstText)).toBeLessThan(journalPageBytes + 1024)
    expect(first.next?.revision).toBe(journalEventLimit - 1)
    const second: JournalPage = await (await client.get(journalPagePath(first.next), { headers })).json()
    expect(second.preferences).toBeNull()
    expect(new Set([...first.events, ...second.events].map((event) => event.id)).size).toBe(
      first.events.length + second.events.length,
    )

    const backdated = {
      kind: 'word',
      id: randomUUID(),
      at: at - 1,
      skill: 'v:usual',
      source: 'classic',
      result: 'correct',
      points: 32,
    }
    expect((await client.patch('/api/journal', { headers, data: { events: [backdated] } })).ok()).toBe(
      true,
    )
    const stale = await client.get(journalPagePath(first.next), { headers })
    expect(stale.status()).toBe(409)
    expect(await stale.json()).toEqual({ error: 'journal_updated' })
    const restarted: JournalPage = await (await client.get('/api/journal', { headers })).json()
    expect(restarted.events[0]).toEqual(backdated)
    expect(restarted.next?.revision).toBe(journalEventLimit)
    const overLimit = await client.patch('/api/journal', {
      headers,
      data: { events: [{ ...backdated, id: randomUUID() }], locale: 'pt-BR' },
    })
    expect(overLimit.status()).toBe(409)
    expect(await overLimit.json()).toEqual({ error: 'journal_full' })
    expect((await (await client.get('/api/journal', { headers })).json()).preferences.locale).toBe('en')
    expect((await client.get('/api/journal?at=0', { headers })).status()).toBe(400)
    console.log('Large journal fixture', {
      events: journalEventLimit,
      storedBytes,
      sessionBytes: Buffer.byteLength(sessionText),
      firstPageBytes: Buffer.byteLength(firstText),
    })
  } finally {
    await client.dispose()
  }
})
