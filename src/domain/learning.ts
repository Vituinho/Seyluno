import type { Level, Topic } from './course'
import type { Feedback } from './tutor'
import type { ConversationMode, ConversationTurn, Scenario } from './conversation'

export const DAY = 86_400_000
const MINUTE = 60_000

export interface Profile {
  name: string
  target: 'en'
  primary: 'pt-BR' | 'en' | 'other'
  goal: 'confidence' | 'travel' | 'work' | 'study'
  level: Level
  topics: Topic[]
  minutes: number
  showStreak: boolean
}

export const defaultProfile: Profile = {
  name: '',
  target: 'en',
  primary: 'pt-BR',
  goal: 'confidence',
  level: 'A2',
  topics: ['everyday'],
  minutes: 10,
  showStreak: true,
}

export const practiceModes = ['classic', 'typing', 'context', 'listening', 'review', 'daily'] as const
export type Source = (typeof practiceModes)[number]
type Evidence = 'correct' | 'assisted' | 'miss'
type EventMeta = { id: string; at: number }
export type LearningEvent = EventMeta &
  (
    | {
        kind: 'lesson'
        lesson: string
        skills: string[]
        activity?: 'reading' | 'listening'
        support?: 'transcript' | 'audio'
      }
    | { kind: 'word'; skill: string; source: Source; result: Evidence; points: number }
    | { kind: 'feedback'; feedback: Feedback }
    | { kind: 'retry'; correctionId: string; skill: string; result: 'correct' | 'miss'; answer?: string }
    | { kind: 'report'; correctionId: string }
    | { kind: 'sound'; skill: string; result: 'correct' | 'miss' }
    | {
        kind: 'conversation'
        thread: string
        mode: ConversationMode
        scenario: Scenario
        turn: ConversationTurn
      }
  )

type NewEvent<T = LearningEvent> = T extends EventMeta ? Omit<T, keyof EventMeta> : never
export function makeEvent(event: NewEvent): LearningEvent {
  return { ...event, id: crypto.randomUUID(), at: Date.now() }
}

export interface SkillEvidence {
  state: 'introduced' | 'assisted' | 'recalled' | 'independent' | 'retained'
  attempts: number
  spacedRecalls: number
  lastIndependent: number | null
  due: number
}

function applyEvidence(
  previous: SkillEvidence,
  result: Evidence,
  at: number,
  production: boolean,
): SkillEvidence {
  const next = { ...previous, attempts: previous.attempts + 1 }
  if (result === 'miss') {
    return {
      ...next,
      spacedRecalls: 0,
      lastIndependent: null,
      state: 'introduced',
      due: at + 10 * MINUTE,
    }
  }
  if (result === 'assisted') {
    if (previous.lastIndependent !== null) return next
    return {
      ...next,
      state: 'assisted',
      due: previous.attempts === 0 ? Math.max(previous.due, at + 10 * MINUTE) : previous.due,
    }
  }
  if (previous.attempts > 0 && at < previous.due) return next

  const recalls = previous.spacedRecalls + 1
  const interval = [1, 3, 7, 14, 30][Math.min(recalls - 1, 4)]
  return {
    ...next,
    spacedRecalls: recalls,
    lastIndependent: at,
    due: at + interval * DAY,
    state: recalls >= 3 ? 'retained' : production ? 'independent' : 'recalled',
  }
}

export function mergeEvents(...logs: LearningEvent[][]): LearningEvent[] {
  const byId = new Map<string, LearningEvent>()
  for (const event of logs.flat()) if (!byId.has(event.id)) byId.set(event.id, event)
  return [...byId.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
}

export function deriveProgress(log: LearningEvent[]) {
  const completed = new Set<string>()
  const activities = new Set<string>()
  const audioOnly = new Set<string>()
  const skills = new Map<string, SkillEvidence>()
  const corrections = new Map<
    string,
    { feedback: Feedback; at: number; verified: boolean; reported: boolean }
  >()
  const days = new Set<string>()
  let xp = 0
  let rounds = 0
  let correct = 0
  const introduce = (skill: string, at: number) => {
    if (!skills.has(skill))
      skills.set(skill, {
        state: 'introduced',
        attempts: 0,
        spacedRecalls: 0,
        lastIndependent: null,
        due: at,
      })
  }
  for (const event of mergeEvents(log)) {
    if (event.kind !== 'report') days.add(localDateKey(event.at))
    switch (event.kind) {
      case 'lesson': {
        const activity = `${event.lesson}:${event.activity ?? 'reading'}`
        if (!activities.has(activity)) xp += 30
        activities.add(activity)
        if (event.activity === 'listening' && event.support === 'audio') audioOnly.add(event.lesson)
        completed.add(event.lesson)
        event.skills.forEach((skill) => introduce(skill, event.at))
        break
      }
      case 'word':
        xp += event.points
        rounds += 1
        if (event.result !== 'miss') correct += 1
        // A typo with the target in view measures copying accuracy.
        if (event.source === 'typing' && event.result === 'miss') break
        introduce(event.skill, event.at)
        skills.set(event.skill, applyEvidence(skills.get(event.skill)!, event.result, event.at, false))
        break
      case 'sound':
        introduce(event.skill, event.at)
        skills.set(event.skill, applyEvidence(skills.get(event.skill)!, event.result, event.at, false))
        break
      case 'feedback':
        corrections.set(event.id, {
          feedback: event.feedback,
          at: event.at,
          verified: false,
          reported: false,
        })
        if (event.feedback.skill) introduce(event.feedback.skill, event.at)
        break
      case 'retry': {
        const correction = corrections.get(event.correctionId)
        if (correction?.feedback.skill !== event.skill) break
        introduce(event.skill, event.at)
        skills.set(event.skill, applyEvidence(skills.get(event.skill)!, event.result, event.at, true))
        if (event.result === 'correct' && !correction.verified) {
          correction.verified = true
          xp += 20
        }
        break
      }
      case 'report': {
        const correction = corrections.get(event.correctionId)
        if (correction) correction.reported = true
        break
      }
      case 'conversation':
        break
    }
  }
  return { completed, activities, audioOnly, skills, corrections, xp, rounds, correct, days }
}

export type Progress = ReturnType<typeof deriveProgress>

export function dueSkills(progress: Progress, now = Date.now()): string[] {
  return [...progress.skills]
    .filter(([, skill]) => skill.due <= now)
    .sort(([, a], [, b]) => a.due - b.due)
    .map(([id]) => id)
}

export function localDateKey(at: number): string {
  const date = new Date(at)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function streak(days: Set<string>, now = Date.now()): number {
  const date = new Date(now)
  date.setHours(12, 0, 0, 0)
  if (!days.has(localDateKey(+date))) date.setDate(date.getDate() - 1)
  let count = 0
  while (days.has(localDateKey(+date))) {
    count += 1
    date.setDate(date.getDate() - 1)
  }
  return count
}
