import { z } from 'zod'
import type { Journal } from '../src/app-state'
import {
  journalEventLimit,
  journalPageBytes,
  journalPageRows,
  type JournalCursor,
  type JournalPage,
} from '../src/domain/journal-page'
import { levels, lessons, soundPairs, wordById } from '../src/domain/course'
import type { LearningEvent } from '../src/domain/learning'
import { feedbackSchema } from '../src/domain/tutor'
import { conversationModes, scenarios, turnSchema } from '../src/domain/conversation'
import { transaction } from './database'
import type { Bindings } from './types'

const profileSchema = z.object({
  name: z.string().max(60),
  target: z.literal('en'),
  primary: z.enum(['pt-BR', 'en', 'other']),
  goal: z.enum(['confidence', 'travel', 'work', 'study']),
  level: z.enum(levels),
  topics: z.array(z.enum(['everyday', 'travel', 'work', 'stories'])).max(4),
  minutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]),
  showStreak: z.boolean(),
})
const meta = {
  id: z.uuid(),
  at: z
    .number()
    .int()
    .positive()
    .refine((at) => at <= Date.now() + 5 * 60_000),
}
const grammarSkill = z
  .string()
  .max(80)
  .regex(/^g:[a-z0-9-]+$/)
const wordSkill = z.string().refine((skill) => skill.startsWith('v:') && wordById.has(skill.slice(2)))
const eventSchema = z.discriminatedUnion('kind', [
  z.object({
    ...meta,
    kind: z.literal('lesson'),
    lesson: z.string().refine((id) => lessons.some((lesson) => lesson.id === id)),
    skills: z.array(wordSkill).max(10),
    activity: z.enum(['reading', 'listening']).optional(),
    support: z.enum(['audio', 'transcript']).optional(),
  }),
  z.object({
    ...meta,
    kind: z.literal('word'),
    skill: wordSkill,
    source: z.enum(['classic', 'typing', 'context', 'listening', 'review', 'daily']),
    result: z.enum(['correct', 'assisted', 'miss']),
    points: z.number().int().min(0).max(96),
  }),
  z.object({ ...meta, kind: z.literal('feedback'), feedback: feedbackSchema }),
  z.object({
    ...meta,
    kind: z.literal('retry'),
    correctionId: z.uuid(),
    skill: grammarSkill,
    result: z.enum(['correct', 'miss']),
    answer: z.string().max(1800).optional(),
  }),
  z.object({ ...meta, kind: z.literal('report'), correctionId: z.uuid() }),
  z.object({
    ...meta,
    kind: z.literal('sound'),
    skill: z.string().refine((skill) => soundPairs.some((pair) => `a:${pair.id}` === skill)),
    result: z.enum(['correct', 'miss']),
  }),
  z.object({
    ...meta,
    kind: z.literal('conversation'),
    thread: z.uuid(),
    mode: z.enum(conversationModes),
    scenario: z.enum(scenarios),
    turn: turnSchema,
  }),
])
export const patchSchema = z.strictObject({
  events: z.array(eventSchema).max(20).optional(),
  profile: profileSchema.optional(),
  locale: z.enum(['en', 'pt-BR']).optional(),
  theme: z.enum(['system', 'light', 'dark']).optional(),
})

export const cursorSchema = z.strictObject({
  at: z.string().regex(/^\d+$/u).transform(Number).pipe(z.number().int().nonnegative()),
  id: z.uuid(),
  revision: z
    .string()
    .regex(/^\d+$/u)
    .transform(Number)
    .pipe(z.number().int().min(1).max(journalEventLimit)),
})

interface PreferencesRow {
  profile: string | null
  locale: Journal['locale']
  theme: Journal['theme']
  event_count: number
}
interface EventRow {
  id: string
  created_at: number
  payload: string
  bytes: number
}

export async function readJournalPage(
  db: Bindings['DB'],
  userId: string,
  cursor: JournalCursor | null,
): Promise<JournalPage | null> {
  const { row, candidates } = await transaction(
    db,
    async (client) => {
      const prefs = await client.query<PreferencesRow>(
        'SELECT profile, locale, theme, event_count FROM journal_preferences WHERE user_id = $1',
        [userId],
      )
      const row = prefs.rows[0]
      if (cursor && cursor.revision !== (row?.event_count ?? 0)) return { row, candidates: [] }
      const query =
        'SELECT id, created_at, payload, octet_length(payload) AS bytes FROM learning_event WHERE user_id = $1'
      const rows = cursor
        ? await client.query<EventRow>(
            query + ' AND (created_at, id) > ($2, $3) ORDER BY created_at, id LIMIT $4',
            [userId, cursor.at, cursor.id, journalPageRows + 1],
          )
        : await client.query<EventRow>(query + ' ORDER BY created_at, id LIMIT $2', [
            userId,
            journalPageRows + 1,
          ])
      return { row, candidates: rows.rows }
    },
    true,
  )
  const revision = row?.event_count ?? 0
  if (cursor && cursor.revision !== revision) return null

  let bytes = 0
  let count = 0
  for (const item of candidates) {
    if (count === journalPageRows || bytes + item.bytes > journalPageBytes) break
    bytes += item.bytes
    count += 1
  }
  if (candidates.length && !count) throw new Error('Journal event exceeds the page budget')
  const last = candidates[count - 1]
  return {
    preferences: cursor
      ? null
      : {
          profile: row?.profile ? profileSchema.parse(JSON.parse(row.profile)) : null,
          locale: row?.locale ?? 'en',
          theme: row?.theme ?? 'system',
        },
    events: candidates.slice(0, count).map((item) => JSON.parse(item.payload) as LearningEvent),
    next: last && count < candidates.length ? { at: last.created_at, id: last.id, revision } : null,
  }
}

export async function writeJournal(
  db: Bindings['DB'],
  userId: string,
  patch: z.infer<typeof patchSchema>,
) {
  const events = patch.events ?? []
  if (!events.length && !patch.profile && !patch.locale && !patch.theme) return
  await transaction(db, async (client) => {
    // Serialize writes for one learner so overlapping batches take locks in a consistent order.
    await client.query('SELECT id FROM "user" WHERE id = $1 FOR NO KEY UPDATE', [userId])
    if (events.length) {
      await client.query(
        `INSERT INTO learning_event(user_id, id, created_at, payload)
         SELECT $1, id, created_at, payload
         FROM unnest($2::uuid[], $3::bigint[], $4::text[]) AS event(id, created_at, payload)
         ON CONFLICT (user_id, id) DO NOTHING`,
        [
          userId,
          events.map(({ id }) => id),
          events.map(({ at }) => at),
          events.map((event) => JSON.stringify(event)),
        ],
      )
    }
    if (patch.profile || patch.locale || patch.theme) {
      await client.query(
        `INSERT INTO journal_preferences(user_id, profile, locale, theme)
         VALUES ($1, $2, coalesce($3, 'en'), coalesce($4, 'system'))
         ON CONFLICT (user_id) DO UPDATE SET
           profile = coalesce(excluded.profile, journal_preferences.profile),
           locale = coalesce($3, journal_preferences.locale),
           theme = coalesce($4, journal_preferences.theme)`,
        [
          userId,
          patch.profile ? JSON.stringify(patch.profile) : null,
          patch.locale ?? null,
          patch.theme ?? null,
        ],
      )
    }
  })
}
