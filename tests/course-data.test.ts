import { expect, it } from 'vitest'
import { lessons, levels, wordById, words } from '../src/domain/course'
import { lessonPractice } from '../src/domain/lesson-practice'

it('ships valid course content and GuessWord vocabulary without database seeding', () => {
  expect(new Set(lessons.map((lesson) => lesson.id)).size).toBe(lessons.length)
  expect(wordById.size).toBe(words.length)
  for (const level of levels) {
    expect(lessons.some((lesson) => lesson.level === level)).toBe(true)
    expect(words.some((word) => word.level === level)).toBe(true)
  }
  for (const lesson of lessons) {
    expect(lesson.vocabulary.every((id) => wordById.has(id))).toBe(true)
    expect(lesson.options[lesson.answer]).toBeTruthy()
    const practice = lessonPractice[lesson.id]
    expect(practice?.options[practice.answer]).toBeTruthy()
  }
})
