import type { Journal } from '../app-state'

export const journalPageRows = 128
export const journalPageBytes = 128 * 1024
export const journalEventLimit = 12_000

export interface JournalCursor {
  at: number
  id: string
  revision: number
}

export interface JournalPage {
  preferences: Omit<Journal, 'events'> | null
  events: Journal['events']
  next: JournalCursor | null
}

export function journalPagePath(cursor: JournalCursor | null) {
  if (!cursor) return '/api/journal'
  const query = new URLSearchParams({
    at: String(cursor.at),
    id: cursor.id,
    revision: String(cursor.revision),
  })
  return `/api/journal?${query}`
}
