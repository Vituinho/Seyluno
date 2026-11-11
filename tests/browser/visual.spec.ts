import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { words } from '../../src/domain/course'

test('landing, daily practice, and lesson fit the viewport and pass core accessibility checks', async ({
  page,
}, info) => {
  for (const [name, path] of [
    ['landing', '/'],
    ['today', '/#/today'],
    ['lesson', '/#/learn/corner-cafe'],
    ['tutor', '/#/tutor'],
    ['guessword', '/#/guessword'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(overflow).toBe(false)
    await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true })
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(
      results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })),
    ).toEqual([])
  }
})

test('keyboard play, Portuguese navigation, and theme preferences', async ({ page }) => {
  await page.goto('/#/guessword/classic')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await page.getByLabel('Difficulty').selectOption('A1')
  await page.getByLabel('Show a sentence clue').uncheck()
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByRole('button', { name: 'Shuffle' }).click()
  const prompt = await page.locator('.round-prompt').textContent()
  const target = words.find((word) => word.definition === prompt)
  expect(target).toBeDefined()
  await page.keyboard.type(target!.text)
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await page.getByLabel('Interface language').selectOption('pt-BR')
  await expect(
    page.getByRole('navigation', { name: 'Prática' }).getByRole('link', { name: 'Lições' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Usar tema escuro' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
})
