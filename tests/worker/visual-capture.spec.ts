import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { devices, expect, test, type Page } from '@playwright/test'

const output = process.env.SEYLUNO_SCREENSHOT_DIR
const audit = process.env.SEYLUNO_SCREENSHOT_A11Y === '1'
const screens = [
  ['landing', '/', 'Learn it. Say it. Live it.'],
  ['onboarding', '/#/onboarding', 'Make it your English'],
  ['today', '/#/today', 'Today’s practice'],
  ['lessons', '/#/learn', 'English in context'],
  ['lesson', '/#/learn/corner-cafe', 'At the corner café'],
  ['listening', '/#/learn/sounds', 'Listen closely'],
  ['tutor', '/#/tutor', 'Write in your own words'],
  ['conversation', '/#/tutor/conversation', 'English conversations'],
  ['grammar', '/#/tutor/grammar', 'From then to now'],
  ['guessword', '/#/guessword', 'GuessWord'],
  ['battle', '/#/battles', 'Word Battles'],
  ['review', '/#/review', 'Spaced review'],
  ['progress', '/#/progress', 'Your progress'],
  ['account', '/#/account', 'Sign in to Seyluno'],
  ['settings', '/#/settings', 'Settings'],
] as const

async function checkScreen(page: Page, label: string) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `${label} horizontal fit`,
  ).toBe(true)
  if (audit) {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(
      violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })),
      label,
    ).toEqual([])
  }
}

test('capture the product review screens', async ({ browser, baseURL }) => {
  test.skip(!output, 'Set SEYLUNO_SCREENSHOT_DIR to capture the review')
  test.setTimeout(120_000)
  for (const [name, device] of [
    ['desktop', devices['Desktop Chrome']],
    ['mobile', devices['Pixel 7']],
  ] as const) {
    const folder = join(output!, name)
    await mkdir(folder, { recursive: true })
    const context = await browser.newContext({ ...device, baseURL, colorScheme: 'light' })
    try {
      const page = await context.newPage()
      for (const [file, url, heading] of screens) {
        await page.goto(url)
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
        await expect(
          page.getByRole('status').filter({ hasText: /Loading practice|Checking account service/ }),
        ).toHaveCount(0)
        if (file === 'account') await expect(page.getByLabel('Email', { exact: true })).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await checkScreen(page, `${name} ${file}`)
        await page.screenshot({
          path: join(folder, `${file}.png`),
          fullPage: true,
          animations: 'disabled',
          scale: 'css',
        })
      }
      await page.goto('/#/guessword/classic')
      await page.getByRole('button', { name: 'Start game' }).click()
      await page.mouse.move(0, 0)
      await checkScreen(page, `${name} round`)
      await page.screenshot({
        path: join(folder, 'round.png'),
        fullPage: true,
        animations: 'disabled',
        scale: 'css',
      })
    } finally {
      await context.close()
    }
  }
})
