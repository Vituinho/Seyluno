import { expect, type Page } from '@playwright/test'
import { lessons } from '../src/domain/course'
import { lessonPractice } from '../src/domain/lesson-practice'

export async function completeLesson(page: Page, id: string) {
  const lesson = lessons.find((item) => item.id === id)!
  const practice = lessonPractice[id]
  await page.getByText(lesson.options[lesson.answer], { exact: true }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Next check' }).click()
  await page.getByText(practice.options[practice.answer], { exact: true }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Finish lesson' }).click()
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeFocused()
}
