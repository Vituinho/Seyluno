import { z } from 'zod'
import { levels } from './course'

export const conversationModes = ['free', 'guided', 'roleplay'] as const
export const scenarios = ['cafe', 'travel', 'interview'] as const
export type ConversationMode = (typeof conversationModes)[number]
export type Scenario = (typeof scenarios)[number]

export const turnSchema = z.object({
  learner: z.string().trim().min(1).max(1200),
  coach: z.string().trim().min(1).max(1000),
})
export type ConversationTurn = z.infer<typeof turnSchema>

export const conversationInput = z.strictObject({
  mode: z.enum(conversationModes),
  scenario: z.enum(scenarios),
  level: z.enum(levels),
  history: z.array(turnSchema).max(6),
  message: z.string().trim().min(1).max(1200),
})

export const conversationReply = z.object({ reply: z.string().trim().min(1).max(1000) })
