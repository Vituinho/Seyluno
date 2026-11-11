import type { Level } from './course'

export const battleRoundMs = 35_000
export const battleRounds = 3
export interface BattleView {
  code: string
  level: Level
  host: boolean
  phase: 'waiting' | 'countdown' | 'playing' | 'finished'
  round: number
  remaining: number
  question: string | null
  submitted: boolean
  scores: { name: string; points: number; self: boolean }[]
}
