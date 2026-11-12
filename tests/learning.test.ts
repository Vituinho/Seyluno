import { describe, expect, it } from 'vitest'
import { DAY, deriveProgress, dueSkills, type LearningEvent } from '../src/domain/learning'
import { answerMatches, buildTiles, gameScore, graphemes, typingWpm } from '../src/domain/guessword'
import { demoFeedback, verifyDemoRetry } from '../src/domain/tutor'

const start = Date.UTC(2026, 10, 1)
const word = (id: string, offset: number, result: 'correct' | 'assisted' | 'miss'): LearningEvent => ({
  id,
  at: start + offset,
  kind: 'word',
  skill: 'v:usual',
  source: 'classic',
  result,
  points: 0,
})

describe('learning evidence', () => {
  it('preserves independent word recall when a copy round contains a typo', () => {
    const recall = word('a', 0, 'correct')
    const typo = { ...word('b', DAY + 10, 'miss'), source: 'typing' } as LearningEvent
    const progress = deriveProgress([recall, typo])
    expect(progress.rounds).toBe(2)
    expect(progress.correct).toBe(1)
    expect(progress.skills.get('v:usual')).toMatchObject({ state: 'recalled', due: start + DAY })
  })
  it('keeps a just-revealed word due until an appropriately spaced recall', () => {
    const first = word('a', 0, 'miss')
    const immediate = word('b', 1000, 'correct')
    const later = word('c', 10 * 60_000, 'correct')
    expect(deriveProgress([first, immediate]).skills.get('v:usual')).toMatchObject({
      spacedRecalls: 0,
      due: start + 10 * 60_000,
    })
    expect(deriveProgress([first, immediate, later]).skills.get('v:usual')).toMatchObject({
      spacedRecalls: 1,
    })
  })
  it('requires three spaced independent recalls to show retention', () => {
    const first = word('a', 0, 'correct')
    const sameDay = word('b', 1000, 'correct')
    const second = word('c', DAY, 'correct')
    const third = word('d', DAY * 4, 'correct')
    expect(deriveProgress([first, sameDay]).skills.get('v:usual')).toMatchObject({
      state: 'recalled',
      spacedRecalls: 1,
      due: start + DAY,
    })
    expect(deriveProgress([third, second, first, sameDay, first]).skills.get('v:usual')).toMatchObject({
      state: 'retained',
      spacedRecalls: 3,
      attempts: 4,
    })
  })
  it('schedules misses quickly and assisted answers without mastery credit', () => {
    const missed = deriveProgress([word('a', 0, 'miss')])
    expect(dueSkills(missed, start)).toEqual([])
    expect(dueSkills(missed, start + 10 * 60_000)).toEqual(['v:usual'])
    const assisted = deriveProgress([word('a', 0, 'assisted')])
    expect(assisted.skills.get('v:usual')).toMatchObject({ state: 'assisted', spacedRecalls: 0 })
  })
  it('lets learners review an exposure immediately and counts a lesson once', () => {
    const first: LearningEvent = {
      id: 'l1',
      kind: 'lesson',
      lesson: 'cafe',
      skills: ['v:usual'],
      at: start,
    }
    const p = deriveProgress([first, { ...first, id: 'l2' }])
    expect(p.xp).toBe(30)
    expect(dueSkills(p, start)).toEqual(['v:usual'])
  })
})

describe('GuessWord', () => {
  it('keeps multiplicity, accents, and grapheme clusters in all tile banks', () => {
    const word = 'e\u0301te\u0301 👩🏾‍💻'
    expect(graphemes(word, 'fr')).toEqual(['é', 't', 'é', ' ', '👩🏾‍💻'])
    for (const rng of [() => 0, () => 0.99]) {
      const tiles = buildTiles(word, 'fr', ['x', 'y', 'z'], rng)
      expect(tiles.filter((tile) => tile === 'é')).toHaveLength(2)
      expect(tiles).toContain('👩🏾‍💻')
    }
  })
  it('honors locale casing and distinguishes meaningful accents', () => {
    expect(answerMatches('I', 'ı', 'tr')).toBe(true)
    expect(answerMatches('CAFE\u0301 ', 'café', 'fr')).toBe(true)
    expect(answerMatches('cafe', 'café', 'fr')).toBe(false)
    expect(answerMatches('ＡＢＣ', 'ABC', 'ja')).toBe(false)
  })
  it('scores accurate play and caps combo and speed bonuses', () => {
    expect(gameScore('B1', true, false, 100, 0)).toBe(44)
    expect(gameScore('B1', false, false, 5, 3)).toBe(0)
    expect(gameScore('B1', true, true, 0, 50)).toBeLessThan(gameScore('B1', true, false, 0, 50))
    expect(typingWpm(25, 30_000)).toBe(10)
    expect(typingWpm(25, 0)).toBeNull()
  })
})

describe('deterministic writing practice', () => {
  const draft = "I'm interested in programming since 2021."
  const context = 'I started when I was in school.'
  it('returns structured feedback for a supported pattern', () => {
    expect(demoFeedback(draft, context)).toMatchObject({
      source: 'demo',
      original: draft,
      skill: 'g:continuing-state',
      correction: "I've been interested in programming since 2021.",
    })
    expect(demoFeedback('I bought a bicycle yesterday.', context).correction).toBeNull()
  })
  it('requires transfer and rejects an echo of the correction', () => {
    const feedback = demoFeedback(draft, context)
    expect(verifyDemoRetry(feedback, "I've been interested in programming since 2021.").passed).toBe(
      false,
    )
    expect(verifyDemoRetry(feedback, "I've lived in Recife since 2019.").passed).toBe(true)
    expect(verifyDemoRetry(feedback, 'I live in Recife since 2019.').passed).toBe(false)
    expect(verifyDemoRetry(feedback, 'I have lived in Recife since yesterday I run.').passed).toBe(false)
  })
})
