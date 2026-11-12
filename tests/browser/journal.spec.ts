import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('journal loading retries a consistent snapshot and keeps account settings available', async ({
  page,
}) => {
  const first = { kind: 'lesson', id: randomUUID(), at: 10, lesson: 'corner-cafe', skills: ['v:usual'] }
  const second = {
    kind: 'word',
    id: randomUUID(),
    at: 11,
    skill: 'v:usual',
    source: 'classic',
    result: 'correct',
    points: 32,
  }
  const preferences = { profile: null, locale: 'en', theme: 'light' }
  let requests = 0
  await page.route('**/api/session', (route) =>
    route.fulfill({
      json: {
        enabled: true,
        ai: false,
        user: { id: 'fixture', name: 'Test learner', email: 'test@example.test' },
      },
    }),
  )
  await page.route(
    (url) => url.pathname === '/api/journal',
    (route) => {
      requests += 1
      if (requests === 1) return route.fulfill({ status: 503, json: { error: 'service_unavailable' } })
      if (requests === 3) return route.fulfill({ status: 409, json: { error: 'journal_updated' } })
      if (requests === 2 || requests === 4)
        return route.fulfill({
          json: {
            preferences,
            events: [first],
            next: { at: first.at, id: first.id, revision: requests },
          },
        })
      return route.fulfill({ json: { preferences: null, events: [second], next: null } })
    },
  )
  await page.goto('/#/progress')
  await expect(page.getByRole('alert')).toHaveText('Your account journal could not load.')
  await page.getByRole('link', { name: 'Account settings' }).click()
  await expect(page.getByText('test@example.test', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export my journal' })).toBeDisabled()
  await page.getByRole('button', { name: 'Retry journal' }).click()
  await expect(page.getByRole('button', { name: 'Export my journal' })).toBeEnabled()
  await page
    .getByRole('navigation', { name: 'Practice' })
    .getByRole('link', { name: 'Progress' })
    .click()
  await expect(page.getByText('1 lesson', { exact: true })).toBeVisible()
  await expect(page.getByText('1 correct out of 1')).toBeVisible()
  expect(requests).toBe(5)
})
