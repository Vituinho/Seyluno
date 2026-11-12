import { feedbackSchema, type Feedback } from '../src/domain/tutor'

const unsignedFeedback = feedbackSchema.omit({ assessment: true })
const encoder = new TextEncoder()

async function assessmentKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

function payload(userId: string, feedback: Feedback) {
  return encoder.encode(
    JSON.stringify(['seyluno-assessment-v1', userId, unsignedFeedback.parse(feedback)]),
  )
}

export async function signAssessment(secret: string, userId: string, feedback: Feedback) {
  const signature = await crypto.subtle.sign(
    'HMAC',
    await assessmentKey(secret),
    payload(userId, feedback),
  )
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '')
}

export async function hasAssessment(secret: string, userId: string, feedback: Feedback) {
  if (feedback.source !== 'ai' || !feedback.assessment) return false
  const bytes = Uint8Array.from(
    atob(feedback.assessment.replaceAll('-', '+').replaceAll('_', '/') + '='),
    (char) => char.charCodeAt(0),
  )
  return crypto.subtle.verify('HMAC', await assessmentKey(secret), bytes, payload(userId, feedback))
}
