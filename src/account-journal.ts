import type { Journal } from './app-state'
import {
  journalEventLimit,
  journalPagePath,
  journalPageRows,
  type JournalCursor,
  type JournalPage,
} from './domain/journal-page'

class JournalUpdated extends Error {}

async function loadJournal(accountId: string, signal: AbortSignal): Promise<Journal> {
  let cursor: JournalCursor | null = null
  let preferences: JournalPage['preferences'] = null
  const events: Journal['events'] = []
  do {
    const response = await fetch(journalPagePath(cursor), {
      headers: { 'x-seyluno-account': accountId },
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    })
    if (response.status === 409 && (await response.json()).error === 'journal_updated')
      throw new JournalUpdated()
    if (!response.ok) throw new Error('Journal unavailable')
    const page: JournalPage = await response.json()
    if (!cursor) preferences = page.preferences
    if (
      !preferences ||
      !Array.isArray(page.events) ||
      page.events.length > journalPageRows ||
      events.length + page.events.length > journalEventLimit ||
      (page.next && !page.events.length)
    ) {
      throw new Error('Invalid journal page')
    }
    events.push(...page.events)
    cursor = page.next
  } while (cursor)
  return { ...preferences, events }
}

export async function loadAccountJournal(accountId: string, signal: AbortSignal): Promise<Journal> {
  try {
    return await loadJournal(accountId, signal)
  } catch (error) {
    if (!(error instanceof JournalUpdated)) throw error
    return loadJournal(accountId, signal)
  }
}
