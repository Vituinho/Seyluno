import { Hono } from 'hono'
import { z } from 'zod'
import { battleRoundMs, battleRounds, type BattleView } from '../src/domain/battle'
import { levels, type Level } from '../src/domain/course'
import { answerMatches, gameScore, shuffle } from '../src/domain/guessword'
import type { WorkerEnv, Bindings } from './types'

const questions: Record<Level, [answer: string, clue: string][]> = {
  A1: [
    ['spoon', 'You eat soup with this.'],
    ['door', 'You open this to enter a room.'],
    ['apple', 'A round fruit that can be red or green.'],
    ['sleep', 'What you normally do at night in bed.'],
    ['cold', 'The opposite of hot.'],
    ['shoe', 'You wear this on your foot when you go outside.'],
  ],
  A2: [
    ['umbrella', 'An object that keeps rain off your head.'],
    ['entrance', 'The place where you go into a building.'],
    ['borrow', 'To use someone’s thing for a while and give it back.'],
    ['wallet', 'A small folding case for money and cards.'],
    ['repair', 'To fix something that is broken.'],
    ['crowded', 'Full of people, with little space to move.'],
  ],
  B1: [
    ['apologize', 'To tell someone you are sorry.'],
    ['afford', 'To have enough money to pay for something.'],
    ['rehearse', 'To practise a performance before showing it to an audience.'],
    ['hesitation', 'A brief pause caused by uncertainty.'],
    ['estimate', 'A rough calculation of a quantity or cost.'],
    ['overlook', 'To fail to notice a detail.'],
  ],
  B2: [
    ['ambiguous', 'Open to more than one interpretation.'],
    ['outweigh', 'To be more important or significant than another factor.'],
    ['premise', 'An idea or statement that an argument is based on.'],
    ['allocate', 'To set aside resources for a specific purpose.'],
    ['resilient', 'Able to recover after hardship or change.'],
    ['contingency', 'A possible future event that a backup plan prepares for.'],
  ],
  C1: [
    ['preclude', 'To make an event or option impossible in advance.'],
    ['tenuous', 'Very weak, uncertain, or poorly supported.'],
    ['salient', 'Especially noticeable or relevant to the matter at hand.'],
    ['conflate', 'To combine separate ideas and treat them as if they were the same.'],
    ['inadvertent', 'Happening by accident or without intention.'],
    ['equivocal', 'Deliberately unclear or open to conflicting interpretations.'],
  ],
}
interface Room {
  code: string
  host_id: string
  guest_id: string | null
  level: Level
  variant: number
  question_order: string | null
  expires_at: number
  started_at: number | null
}
const roomCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-F0-9]{16}$/)
const roomLifetime = 30 * 60_000
const gameLength = battleRoundMs * battleRounds
const newCode = () =>
  [...crypto.getRandomValues(new Uint8Array(8))]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
const activeRoom = (db: Bindings['DB'], code: string, now: number) =>
  db
    .prepare(
      `
  SELECT room.*, guest.user_id AS guest_id
  FROM battle_room room LEFT JOIN battle_guest guest USING(code)
  WHERE room.code = ? AND expires_at > ?
`,
    )
    .bind(code, now)
    .first<Room>()
const isMember = (room: Room | null, id: string): room is Room =>
  !!room && (room.host_id === id || room.guest_id === id)
const roundQuestion = (room: Room, round: number) => {
  const pool = questions[room.level]
  const index = room.question_order
    ? (JSON.parse(room.question_order) as number[])[round]
    : (room.variant + round) % pool.length
  return pool[index]
}

export const battles = new Hono<WorkerEnv>()
battles.use('*', async (c, next) => {
  if (c.req.header('x-seyluno-account') !== c.var.user.id)
    return c.json({ error: 'account_changed' }, 409)
  await next()
})

battles.post('/', async (c) => {
  const input = z.object({ level: z.enum(levels) }).safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_level' }, 400)
  const now = Date.now()
  const id = c.var.user.id
  const code = newCode()
  const pool = questions[input.data.level]
  const order = shuffle(
    pool.map((_, index) => index),
    () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32,
  ).slice(0, battleRounds)
  const created = await c.env.DB.prepare(
    `
    INSERT INTO battle_room(code, host_id, level, variant, expires_at, question_order)
    SELECT ?, ?, ?, 0, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM battle_room WHERE host_id = ? AND expires_at > ? AND (started_at IS NULL OR started_at + ? > ?))
    RETURNING code
  `,
  )
    .bind(
      code,
      id,
      input.data.level,
      now + roomLifetime,
      JSON.stringify(order),
      id,
      now,
      gameLength,
      now,
    )
    .first<{ code: string }>()
  if (created) return c.json(created, 201)
  const existing = await c.env.DB.prepare(
    `
    SELECT code FROM battle_room WHERE host_id = ? AND expires_at > ? AND (started_at IS NULL OR started_at + ? > ?) LIMIT 1
  `,
  )
    .bind(id, now, gameLength, now)
    .first<{ code: string }>()
  return existing ? c.json(existing) : c.json({ error: 'room_unavailable' }, 409)
})

battles.post('/join', async (c) => {
  const input = z.object({ code: roomCode }).safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_room_code' }, 400)
  const { code } = input.data
  const id = c.var.user.id
  const now = Date.now()
  await c.env.DB.prepare(
    `
    INSERT INTO battle_guest(code, user_id)
    SELECT code, ? FROM battle_room WHERE code = ? AND expires_at > ? AND started_at IS NULL AND host_id <> ?
    ON CONFLICT(code) DO NOTHING
  `,
  )
    .bind(id, code, now, id)
    .run()
  const room = await activeRoom(c.env.DB, code, now)
  return isMember(room, id) ? c.json({ code }) : c.json({ error: 'room_unavailable' }, 404)
})

battles.get('/:code', async (c) => {
  const now = Date.now()
  const code = roomCode.safeParse(c.req.param('code'))
  if (!code.success) return c.json({ error: 'room_unavailable' }, 404)
  const id = c.var.user.id
  const room = await activeRoom(c.env.DB, code.data, now)
  if (!isMember(room, id)) return c.json({ error: 'room_unavailable' }, 404)
  const elapsed = room.started_at === null ? 0 : now - room.started_at
  const round = Math.max(0, Math.min(battleRounds, Math.floor(elapsed / battleRoundMs)))
  let phase: BattleView['phase'] = 'waiting'
  if (room.started_at !== null)
    phase = elapsed < 0 ? 'countdown' : round < battleRounds ? 'playing' : 'finished'
  const scores = await c.env.DB.prepare(
    `
    SELECT user.id, user.name, coalesce(sum(attempt.points), 0) AS points
    FROM user LEFT JOIN battle_attempt attempt ON attempt.user_id = user.id AND attempt.code = ?
    WHERE user.id IN (?, ?) GROUP BY user.id ORDER BY points DESC, user.name, user.id
  `,
  )
    .bind(room.code, room.host_id, room.guest_id)
    .all<{ id: string; name: string; points: number }>()
  const attempt =
    phase === 'playing'
      ? await c.env.DB.prepare(
          `
    SELECT 1 FROM battle_attempt WHERE code = ? AND user_id = ? AND round = ?
  `,
        )
          .bind(room.code, id, round)
          .first()
      : null
  return c.json<BattleView>({
    code: room.code,
    level: room.level,
    host: room.host_id === id,
    phase,
    round,
    remaining:
      phase === 'playing'
        ? battleRoundMs - (elapsed % battleRoundMs)
        : phase === 'countdown'
          ? -elapsed
          : 0,
    question: phase === 'playing' ? roundQuestion(room, round)[1] : null,
    submitted: !!attempt,
    scores: scores.results.map((row) => ({ name: row.name, points: row.points, self: row.id === id })),
  })
})

battles.post('/:code/start', async (c) => {
  const now = Date.now()
  const started = await c.env.DB.prepare(
    `
    UPDATE battle_room SET started_at = ?, expires_at = max(expires_at, ?)
    WHERE code = ? AND host_id = ? AND expires_at > ? AND started_at IS NULL
    AND EXISTS (SELECT 1 FROM battle_guest WHERE code = battle_room.code)
    RETURNING code
  `,
  )
    .bind(now + 5000, now + gameLength + 5 * 60_000, c.req.param('code'), c.var.user.id, now)
    .first()
  return started ? c.json({ started: true }) : c.json({ error: 'room_not_ready' }, 409)
})

battles.post('/:code/attempt', async (c) => {
  const input = z
    .object({
      round: z
        .number()
        .int()
        .min(0)
        .max(battleRounds - 1),
      answer: z.string().trim().min(1).max(100),
    })
    .safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_answer' }, 400)
  const id = c.var.user.id
  const now = Date.now()
  const room = await activeRoom(c.env.DB, c.req.param('code'), now)
  if (!isMember(room, id) || room.started_at === null) return c.json({ error: 'room_unavailable' }, 404)
  const elapsed = now - room.started_at
  const round = Math.floor(elapsed / battleRoundMs)
  if (round !== input.data.round || round >= battleRounds) return c.json({ error: 'round_closed' }, 409)
  const correct = answerMatches(input.data.answer, roundQuestion(room, round)[0], 'en')
  const points = gameScore(room.level, correct, false, (elapsed % battleRoundMs) / 1000, 0)
  const attempt = await c.env.DB.prepare(
    `
    INSERT INTO battle_attempt(code, user_id, round, points, correct)
    SELECT room.code, ?, ?, ?, ? FROM battle_room room LEFT JOIN battle_guest guest USING(code)
    WHERE room.code = ? AND room.started_at = ? AND room.expires_at > ? AND ? IN (room.host_id, guest.user_id)
    ON CONFLICT(code, user_id, round) DO NOTHING RETURNING points
  `,
  )
    .bind(id, round, points, Number(correct), room.code, room.started_at, now, id)
    .first()
  return attempt ? c.json({ correct, points }) : c.json({ error: 'round_closed' }, 409)
})
