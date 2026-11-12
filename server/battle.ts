import { Hono } from 'hono'
import { z } from 'zod'
import { battleRoundMs, battleRounds, type BattleView } from '../src/domain/battle'
import { levels, type Level } from '../src/domain/course'
import { answerMatches, gameScore, shuffle } from '../src/domain/guessword'
import { transaction } from './database'
import type { AppEnv, Bindings } from './types'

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
const activeRoom = async (db: Bindings['DB'], code: string, now: number) => {
  const { rows } = await db.query<Room>(
    `
  SELECT room.*, guest.user_id AS guest_id
  FROM battle_room room LEFT JOIN battle_guest guest USING(code)
  WHERE room.code = $1 AND expires_at > $2
`,
    [code, now],
  )
  return rows[0] ?? null
}
const isMember = (room: Room | null, id: string): room is Room =>
  !!room && (room.host_id === id || room.guest_id === id)
const roundQuestion = (room: Room, round: number) => {
  const pool = questions[room.level]
  const index = room.question_order
    ? (JSON.parse(room.question_order) as number[])[round]
    : (room.variant + round) % pool.length
  return pool[index]
}

export const battles = new Hono<AppEnv>()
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
  const result = await transaction(c.env.runtime.DB, async (client) => {
    // Serialize room creation per host, including simultaneous requests from different replicas.
    await client.query('SELECT id FROM "user" WHERE id = $1 FOR NO KEY UPDATE', [id])
    const existing = await client.query<{ code: string }>(
      `SELECT code FROM battle_room WHERE host_id = $1 AND expires_at > $2
         AND (started_at IS NULL OR started_at + $3::bigint > $2) LIMIT 1`,
      [id, now, gameLength],
    )
    if (existing.rows[0]) return { code: existing.rows[0].code, created: false }
    await client.query(
      `INSERT INTO battle_room(code, host_id, level, variant, expires_at, question_order)
       VALUES ($1, $2, $3, 0, $4, $5)`,
      [code, id, input.data.level, now + roomLifetime, JSON.stringify(order)],
    )
    return { code, created: true }
  })
  return c.json({ code: result.code }, result.created ? 201 : 200)
})

battles.post('/join', async (c) => {
  const input = z.object({ code: roomCode }).safeParse(await c.req.json().catch(() => null))
  if (!input.success) return c.json({ error: 'invalid_room_code' }, 400)
  const { code } = input.data
  const id = c.var.user.id
  const now = Date.now()
  await c.env.runtime.DB.query(
    `
    INSERT INTO battle_guest(code, user_id)
    SELECT code, $1 FROM battle_room WHERE code = $2 AND expires_at > $3 AND started_at IS NULL AND host_id <> $1
    FOR NO KEY UPDATE
    ON CONFLICT(code) DO NOTHING
  `,
    [id, code, now],
  )
  const room = await activeRoom(c.env.runtime.DB, code, now)
  return isMember(room, id) ? c.json({ code }) : c.json({ error: 'room_unavailable' }, 404)
})

battles.get('/:code', async (c) => {
  const now = Date.now()
  const code = roomCode.safeParse(c.req.param('code'))
  if (!code.success) return c.json({ error: 'room_unavailable' }, 404)
  const id = c.var.user.id
  const room = await activeRoom(c.env.runtime.DB, code.data, now)
  if (!isMember(room, id)) return c.json({ error: 'room_unavailable' }, 404)
  const elapsed = room.started_at === null ? 0 : now - room.started_at
  const round = Math.max(0, Math.min(battleRounds, Math.floor(elapsed / battleRoundMs)))
  let phase: BattleView['phase'] = 'waiting'
  if (room.started_at !== null)
    phase = elapsed < 0 ? 'countdown' : round < battleRounds ? 'playing' : 'finished'
  const scores = await c.env.runtime.DB.query<{ id: string; name: string; points: number }>(
    `
    SELECT learner.id, learner.name, coalesce(sum(attempt.points), 0)::integer AS points
    FROM "user" learner LEFT JOIN battle_attempt attempt ON attempt.user_id = learner.id AND attempt.code = $1
    WHERE learner.id IN ($2, $3) GROUP BY learner.id ORDER BY points DESC, learner.name, learner.id
  `,
    [room.code, room.host_id, room.guest_id],
  )
  const attempt =
    phase === 'playing'
      ? await c.env.runtime.DB.query(
          'SELECT 1 FROM battle_attempt WHERE code = $1 AND user_id = $2 AND round = $3',
          [room.code, id, round],
        )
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
    submitted: !!attempt?.rowCount,
    scores: scores.rows.map((row) => ({ name: row.name, points: row.points, self: row.id === id })),
  })
})

battles.post('/:code/start', async (c) => {
  const now = Date.now()
  const started = await c.env.runtime.DB.query(
    `
    UPDATE battle_room SET started_at = $1, expires_at = greatest(expires_at, $2)
    WHERE code = $3 AND host_id = $4 AND expires_at > $5 AND started_at IS NULL
    AND EXISTS (SELECT 1 FROM battle_guest WHERE code = battle_room.code)
    RETURNING code
  `,
    [now + 5000, now + gameLength + 5 * 60_000, c.req.param('code'), c.var.user.id, now],
  )
  return started.rowCount ? c.json({ started: true }) : c.json({ error: 'room_not_ready' }, 409)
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
  const room = await activeRoom(c.env.runtime.DB, c.req.param('code'), now)
  if (!isMember(room, id) || room.started_at === null) return c.json({ error: 'room_unavailable' }, 404)
  const elapsed = now - room.started_at
  const round = Math.floor(elapsed / battleRoundMs)
  if (round !== input.data.round || round >= battleRounds) return c.json({ error: 'round_closed' }, 409)
  const correct = answerMatches(input.data.answer, roundQuestion(room, round)[0], 'en')
  const points = gameScore(room.level, correct, false, (elapsed % battleRoundMs) / 1000, 0)
  const attempt = await c.env.runtime.DB.query(
    `
    INSERT INTO battle_attempt(code, user_id, round, points, correct)
    SELECT room.code, $1, $2, $3, $4 FROM battle_room room LEFT JOIN battle_guest guest USING(code)
    WHERE room.code = $5 AND room.started_at = $6 AND room.expires_at > $7 AND $1 IN (room.host_id, guest.user_id)
    ON CONFLICT(code, user_id, round) DO NOTHING RETURNING points
  `,
    [id, round, points, correct, room.code, room.started_at, now],
  )
  return attempt.rowCount ? c.json({ correct, points }) : c.json({ error: 'round_closed' }, 409)
})
