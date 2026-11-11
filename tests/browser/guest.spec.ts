import { expect, test } from '@playwright/test'

test('guest completes a lesson, retrieves a word, and resumes progress', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Learn it. Say it. Live it.' })).toBeVisible()
  await page.getByRole('link', { name: 'Start learning' }).click()
  await page.getByRole('button', { name: 'Start my practice' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByText('She wants to drink her coffee in the café.').click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Finish lesson' }).click()
  await page.getByRole('link', { name: 'Review vocabulary' }).click()
  await page.getByRole('link', { name: 'Start review' }).click()
  await page.getByRole('button', { name: 'Start review' }).click()
  await page.getByRole('textbox', { name: 'Your answer' }).fill('usual')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Practice' })
    .getByRole('link', { name: 'Progress' })
    .click()
  await expect(page.getByText('1 lesson', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('1 lesson', { exact: true })).toBeVisible()
})

test('writing coach explains a correction and verifies a new sentence', async ({ page }) => {
  await page.goto('/#/tutor')
  await page.getByLabel('Your first sentence').fill("I'm interested in programming since 2021.")
  await page.getByLabel('Add a detail').fill('I started while I was in school.')
  await page.getByRole('button', { name: 'Get feedback' }).click()
  await expect(
    page.getByText("I've been interested in programming since 2021.", { exact: true }),
  ).toBeVisible()
  await page.getByLabel('Your new sentence').fill("I've lived in Recife since 2019.")
  await page.getByRole('button', { name: 'Verify retry' }).click()
  await expect(page.getByRole('status').getByText('Retry verified', { exact: true })).toBeVisible()
})

test('grammar practice leads to an independent retry', async ({ page }) => {
  await page.goto('/#/tutor/grammar')
  await page.getByText('I’ve worked from home since 2022.', { exact: true }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Use it in a new sentence' }).click()
  await expect(page.getByText("I've worked from home since 2022.", { exact: true })).toBeVisible()
  await page.getByLabel('Your new sentence').fill("I've lived in Recife since 2019.")
  await page.getByRole('button', { name: 'Verify retry' }).click()
  await expect(page.getByRole('status').getByText('Retry verified', { exact: true })).toBeVisible()
})

test('a configured conversation retries cleanly after a provider failure', async ({ page }) => {
  const requests: { mode: string; scenario: string; history: unknown[]; message: string }[] = []
  await page.route('**/api/session', (route) =>
    route.fulfill({
      json: {
        enabled: true,
        ai: true,
        user: { id: 'local-browser-fixture', name: 'Casey', email: 'casey@example.test' },
        journal: { locale: 'en', theme: 'light', profile: null, events: [] },
      },
    }),
  )
  await page.route('**/api/journal', (route) => route.fulfill({ json: { saved: true } }))
  await page.route('**/api/tutor/conversation', (route) => {
    requests.push(route.request().postDataJSON())
    if (requests.length === 1)
      return route.fulfill({ status: 503, json: { error: 'tutor_unavailable' } })
    return route.fulfill({
      json: {
        reply:
          requests.length === 2
            ? 'Yes. The train leaves from platform two.'
            : 'You can buy one at the ticket counter.',
      },
    })
  })
  await page.goto('/#/tutor/conversation')
  await page.getByLabel('Conversation type').selectOption('roleplay')
  await page.getByLabel('Scenario').selectOption('travel')
  await page.getByLabel('Your message').fill('How can I get to Brighton?')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('alert')).toContainText('Your message is still here')
  await expect(page.getByLabel('Your message')).toHaveValue('How can I get to Brighton?')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText('Yes. The train leaves from platform two.', { exact: true })).toBeVisible()
  await page.getByLabel('Your message').fill('Where can I buy a ticket?')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText('You can buy one at the ticket counter.', { exact: true })).toBeVisible()
  expect(requests[2]).toMatchObject({
    mode: 'roleplay',
    scenario: 'travel',
    history: [
      { learner: 'How can I get to Brighton?', coach: 'Yes. The train leaves from platform two.' },
    ],
  })
})
