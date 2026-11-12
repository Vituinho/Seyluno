import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import {
  journalEventLimit,
  journalPageBytes,
  journalPagePath,
  journalPageRows,
  type JournalPage,
} from '../../src/domain/journal-page'
import { createAccount, openTestDatabase } from './account-fixture'

test('a near-capacity journal uses bounded pages and detects an intervening backdated write', async ({
  playwright,
  baseURL,
}) => {
  const client = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'CF-Connecting-IP': '192.0.2.70' },
  })
  try {
    const { headers } = await createAccount(client, 'Large journal fixture')
    const userId = headers['X-Seyluno-Account']
    const db = openTestDatabase(false)
    const at = Date.now() - 100_000
    let storedBytes = 0
    try {
      const insert = db.prepare(
        'INSERT INTO learning_event(user_id, id, created_at, payload) VALUES (?, ?, ?, ?)',
      )
      db.exec('BEGIN IMMEDIATE')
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
        insert.run(userId, id, atEvent, serialized)
      }
      db.exec('COMMIT')
    } finally {
      db.close()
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
