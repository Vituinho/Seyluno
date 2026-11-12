import { expect, test, type Page } from '@playwright/test'
import { lessons, words } from '../../src/domain/course'
import { lessonPractice } from '../../src/domain/lesson-practice'
import { completeLesson } from '../complete-lesson'

test('every lesson tests meaning and transfer and offers contextual writing', async ({ page }) => {
  for (const lesson of lessons) {
    await page.goto(`/#/learn/${lesson.id}`)
    await expect(page.getByRole('heading', { name: lesson.title, exact: true })).toBeVisible()
    await page
      .getByText(lesson.options[(lesson.answer + 1) % lesson.options.length], { exact: true })
      .click()
    await page.getByRole('button', { name: 'Check answer' }).click()
    await expect(page.getByRole('status')).toContainText('Try another answer.')
    await completeLesson(page, lesson.id)
    await page.getByRole('link', { name: 'Write my own answer' }).click()
    await expect(page.getByText(lessonPractice[lesson.id].prompt.en, { exact: true })).toBeVisible()
  }
  await page.goto('/#/progress')
  await expect(page.getByText('5 lessons', { exact: true })).toBeVisible()
})

test('transcript completion records assisted listening', async ({ page }) => {
  await page.goto('/#/learn/train-ticket')
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expect(
    page.getByText('Play the audio or open the transcript to begin the checks.'),
  ).toBeVisible()
  await page.getByText('Read transcript', { exact: true }).click()
  await completeLesson(page, 'train-ticket')
  const support = await page.evaluate(
    () => JSON.parse(localStorage.getItem('seyluno.journal.v1')!).events[0].support,
  )
  expect(support).toBe('transcript')
})

test('Typing Rush, Context Challenge, and Listening Guess record the right evidence', async ({
  page,
}) => {
  await page.addInitScript(() => {
    speechSynthesis.speak = (utterance) => {
      document.body.dataset.spoken = utterance.text
      utterance.onstart?.(new Event('start') as SpeechSynthesisEvent)
      utterance.onend?.(new Event('end') as SpeechSynthesisEvent)
    }
  })
  const solve = async (answer: string) => {
    await page.getByRole('textbox', { name: 'Your answer' }).fill(answer)
    await page.getByRole('button', { name: 'Check answer' }).click()
    await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  }
  await page.goto('/#/guessword/typing')
  await page.getByRole('button', { name: 'Start game' }).click()
  await solve((await page.locator('.round-prompt').textContent())!)
  await page.goto('/#/guessword/context')
  await page.getByRole('button', { name: 'Start game' }).click()
  const example = await page.locator('.round-prompt').textContent()
  await solve(words.find((word) => word.example === example)!.text)
  await page.goto('/#/guessword/listening')
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByRole('button', { name: 'Play word' }).click()
  await solve((await page.locator('body').getAttribute('data-spoken'))!)
  const events = await page.evaluate(
    () => JSON.parse(localStorage.getItem('seyluno.journal.v1')!).events,
  )
  expect(
    events.map((event: { source: string; result: string }) => [event.source, event.result]),
  ).toEqual([
    ['typing', 'assisted'],
    ['context', 'correct'],
    ['listening', 'correct'],
  ])
})

async function visibleWord(page: Page) {
  const definition = await page.locator('.round-prompt').textContent()
  return words.find((word) => word.definition === definition)!.text
}

test('Classic accepts keyboard immediately and Daily accepts touch tiles without repeating credit', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#/guessword/classic')
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('form', { name: 'Current word' })).toBeFocused()
  await page.keyboard.type(await visibleWord(page))
  await page.keyboard.press('Enter')
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await page.goto('/#/guessword/daily')
  await page.getByRole('button', { name: 'Start game' }).click()
  const letters = page.getByRole('group', { name: 'Letter tiles' })
  for (const letter of await visibleWord(page)) {
    const tile = letters
      .getByRole('button', { name: letter, exact: true })
      .and(page.locator('[aria-disabled="false"]'))
      .first()
    if (isMobile) await tile.tap()
    else await tile.click()
  }
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByText('You solved today’s word at this level.')).toBeVisible()
})
