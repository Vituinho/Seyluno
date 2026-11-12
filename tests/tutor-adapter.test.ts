import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { continueConversation, evaluateRetry, evaluateWriting } from '../server/tutor'

const mock =
  (reply: unknown) =>
  async <T>(_prompt: string, _data: object, schema: z.ZodType<T>) =>
    schema.parse(reply)

describe('structured tutor contract', () => {
  it('retains the learner text and removes mastery fields from a style suggestion', async () => {
    const feedback = await evaluateWriting(
      { original: 'I like the film.', context: 'It was fun.' },
      mock({
        correction: 'I enjoyed the film.',
        category: 'style',
        explanation: 'Both sentences are valid.',
        alternative: null,
        skill: 'g:past',
        practice: 'Try another.',
        confidence: 0.9,
      }),
    )
    expect(feedback).toMatchObject({
      source: 'ai',
      original: 'I like the film.',
      category: 'style',
      skill: null,
      practice: null,
    })
  })
  it('rejects malformed model feedback and validates retry responses', async () => {
    const input = { original: 'I lived here since 2021.', context: '' }
    await expect(evaluateWriting(input, mock({ correction: 42 }))).rejects.toThrow()
    const feedback = await evaluateWriting(
      input,
      mock({
        correction: "I've lived here since 2021.",
        category: 'grammar',
        explanation: 'Use the present perfect.',
        alternative: null,
        skill: 'g:continuing-state',
        practice: 'Write about a new place.',
        confidence: 0.9,
      }),
    )
    const verification = await evaluateRetry(
      { feedback, answer: "I've worked here since last year." },
      mock({
        passed: true,
        explanation: 'Correct transfer.',
      }),
    )
    expect(verification.passed).toBe(true)
  })
  it('passes bounded learner history and validates the conversation reply', async () => {
    const history = Array.from({ length: 6 }, () => ({
      learner: 'a'.repeat(1200),
      coach: 'b'.repeat(1000),
    }))
    const message = 'Is the next train stopping in Brighton?'
    const reply = await continueConversation(
      { mode: 'roleplay', scenario: 'travel', level: 'A2', history, message },
      async (prompt, data, schema) => {
        expect(prompt).toContain('railway station attendant')
        expect(data).toMatchObject({ message })
        expect((data as { history: unknown[] }).history.length).toBeLessThan(6)
        return schema.parse({ reply: 'Yes. It leaves from platform two.' })
      },
    )
    expect(reply.reply).toContain('platform two')
  })
})
