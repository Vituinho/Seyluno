import { expect, test } from 'vitest'
import { demoFeedback } from '../src/domain/tutor'
import { hasAssessment, signAssessment } from '../worker/assessment'

test('a tutor assessment binds the validated feedback and learner account', async () => {
  const secret = crypto.randomUUID() + crypto.randomUUID()
  const feedback = {
    ...demoFeedback("I'm interested in programming since 2021.", 'I am still learning.'),
    source: 'ai' as const,
  }
  const assessment = await signAssessment(secret, 'first', feedback)
  expect(await hasAssessment(secret, 'first', { ...feedback, assessment })).toBe(true)
  expect(await hasAssessment(secret, 'second', { ...feedback, assessment })).toBe(false)
  expect(await hasAssessment(secret, 'first', { ...feedback, skill: 'g:article', assessment })).toBe(
    false,
  )
  expect(await hasAssessment(secret, 'first', feedback)).toBe(false)
})
