import { z } from 'zod'
import { normalizeAnswer } from './guessword'

export const feedbackSchema = z.object({
  source: z.enum(['demo', 'ai']),
  original: z.string().max(1800),
  context: z.string().max(1800),
  correction: z.string().max(1800).nullable(),
  category: z.enum(['grammar', 'word-choice', 'style', 'none']),
  explanation: z.string().max(1800),
  alternative: z.string().max(1800).nullable(),
  skill: z
    .string()
    .max(80)
    .regex(/^g:[a-z0-9-]+$/)
    .nullable(),
  practice: z.string().max(800).nullable(),
  confidence: z.number().min(0).max(1),
  assessment: z.string().regex(/^[A-Za-z0-9_-]{43}$/u).optional(),
})
export type Feedback = z.infer<typeof feedbackSchema>
export const verificationSchema = z.object({ passed: z.boolean(), explanation: z.string().max(1200) })
export type Verification = z.infer<typeof verificationSchema>

const timeStart =
  /^(?:\d{4}|last (?:year|month|summer|winter|week|monday)|yesterday|(?:this|that) (?:morning|year)|(?:january|february|march|april|may|june|july|august|september|october|november|december)(?: \d{4})?)[.!?]?$/i
const practice =
  'Write a new sentence about where you live, work, or study. Use “have been” or “have lived” and say when it began with “since”.'

export function demoFeedback(original: string, context: string): Feedback {
  const base: Feedback = {
    source: 'demo',
    original,
    context,
    correction: null,
    category: 'none',
    alternative: null,
    skill: null,
    practice: null,
    confidence: 0,
    explanation:
      'This sample coach checks a limited set of continuing-state patterns. Try “I’m interested in programming since 2021” to practice a supported correction.',
  }
  const match = /^(I(?:['’]m| am)|I live|I work|I study) (.+?) since ([^.!?]+)[.!?]?$/iu.exec(
    original.trim(),
  )
  if (!match || !timeStart.test(match[3])) return base

  const verbs: Record<string, string> = { 'i live': 'lived', 'i work': 'worked', 'i study': 'studied' }
  return {
    ...base,
    correction: `I've ${verbs[match[1].toLowerCase()] ?? 'been'} ${match[2]} since ${match[3]}.`,
    category: 'grammar',
    explanation:
      'For a state that began in the past and continues now, use the present perfect. Use “since” with its starting point.',
    skill: 'g:continuing-state',
    practice,
    confidence: 0.95,
  }
}

export function verifyDemoRetry(feedback: Feedback, answer: string): Verification {
  const text = normalizeAnswer(answer, 'en').replace(/[.!?]+$/u, '')
  const corrected = normalizeAnswer(feedback.correction ?? '', 'en').replace(/[.!?]+$/u, '')
  const pattern = /^(?:i have|i've) (?:been|lived|worked|studied) (.{2,}?) since (.+)$/u.exec(text)
  const originalIdea = corrected.match(
    /^(?:i have|i've) (?:been|lived|worked|studied) (.+?) since /u,
  )?.[1]
  const passed =
    feedback.skill === 'g:continuing-state' &&
    !!pattern &&
    timeStart.test(pattern[2]) &&
    pattern[1] !== originalIdea
  return {
    passed,
    explanation: passed
      ? 'You used the present perfect with a starting point in a new sentence.'
      : 'Try a different idea in the form “I’ve lived/worked/been … since [starting point]”. Include a year or a time such as “last summer”.',
  }
}
