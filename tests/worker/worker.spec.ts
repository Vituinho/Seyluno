import { expect, test, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const samplePassword = 'Local-test-password-28'
const signUp = (api: APIRequestContext, name: string) =>
  api.post('/api/auth/sign-up/email', {
    data: { name, email: `${randomUUID()}@example.test`, password: samplePassword },
  })

test('browser account onboarding, sign-out, login, and progress recovery', async ({ page }) => {
  const email = `${randomUUID()}@example.test`
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Create an account' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Casey')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(samplePassword)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Today’s practice' })).toBeVisible()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByText('She wants to drink her coffee in the café.').click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  const synced = page.waitForResponse(
    (response) => response.url().endsWith('/api/journal') && response.ok(),
  )
  await page.getByRole('button', { name: 'Finish lesson' }).click()
  await synced
  await page.getByRole('link', { name: 'Profile and settings' }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText('Guest practice stays in this browser.')).toBeVisible()
  await page.getByRole('link', { name: 'Sign in or create an account' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(samplePassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today’s practice' })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Practice' })
    .getByRole('link', { name: 'Progress' })
    .click()
  await expect(page.getByText('1 lesson', { exact: true })).toBeVisible()
})

test('separate accounts keep separate journals and can delete their account data', async ({
  playwright,
  baseURL,
}) => {
  const first = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'CF-Connecting-IP': '192.0.2.11' },
  })
  const second = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'CF-Connecting-IP': '192.0.2.12' },
  })
  try {
    expect((await signUp(first, 'First')).status()).toBe(200)
    expect((await signUp(second, 'Second')).status()).toBe(200)
    const { user } = await (await first.get('/api/session')).json()
    const headers = { 'X-Seyluno-Account': user.id as string }
    const event = {
      id: randomUUID(),
      at: Date.now(),
      kind: 'lesson',
      lesson: 'corner-cafe',
      skills: ['v:usual'],
    }
    expect((await first.patch('/api/journal', { headers, data: { events: [event] } })).ok()).toBe(true)
    expect((await first.patch('/api/journal', { headers, data: { events: [event] } })).ok()).toBe(true)
    expect((await second.patch('/api/journal', { headers, data: { events: [event] } })).status()).toBe(
      409,
    )
    expect((await (await first.get('/api/session')).json()).journal.events).toHaveLength(1)
    expect((await (await second.get('/api/session')).json()).journal.events).toHaveLength(0)
    expect(
      (
        await first.patch('/api/journal', {
          headers: { Origin: 'https://unrelated.example' },
          data: { locale: 'pt-BR' },
        })
      ).status(),
    ).toBe(403)
    expect(
      (await first.post('/api/auth/delete-user', { data: { password: samplePassword } })).ok(),
    ).toBe(true)
    expect((await (await first.get('/api/session')).json()).user).toBeNull()
  } finally {
    await first.dispose()
    await second.dispose()
  }
})

test('a private room starts with two players and accepts one score per player and round', async ({
  playwright,
  baseURL,
}) => {
  const options = (ip: string) => ({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'CF-Connecting-IP': ip },
  })
  const host = await playwright.request.newContext(options('192.0.2.21'))
  const friend = await playwright.request.newContext(options('192.0.2.22'))
  const outsider = await playwright.request.newContext(options('192.0.2.23'))
  try {
    expect((await signUp(host, 'Host')).ok()).toBe(true)
    expect((await signUp(friend, 'Friend')).ok()).toBe(true)
    expect((await signUp(outsider, 'Outsider')).ok()).toBe(true)
    const created = await host.post('/api/battles', { data: { level: 'A1' } })
    expect(created.status()).toBe(201)
    const { code } = await created.json()
    const path = `/api/battles/${code}`
    expect((await outsider.get(path)).status()).toBe(404)
    expect((await host.post(`${path}/start`, { data: {} })).status()).toBe(409)
    expect((await friend.post('/api/battles/join', { data: { code } })).ok()).toBe(true)
    expect((await host.post(`${path}/start`, { data: {} })).ok()).toBe(true)
    await expect
      .poll(async () => (await (await friend.get(path)).json()).phase, { timeout: 9000 })
      .toBe('playing')
    const view = await (await friend.get(path)).json()
    expect(view).toMatchObject({ round: 0, submitted: false, question: expect.any(String) })
    const answers: Record<string, string> = {
      'You eat soup with this.': 'spoon',
      'You open this to enter a room.': 'door',
      'A round fruit that can be red or green.': 'apple',
      'What you normally do at night in bed.': 'sleep',
      'The opposite of hot.': 'cold',
      'You wear this on your foot when you go outside.': 'shoe',
    }
    const data = { round: 0, answer: answers[view.question] }
    const submissions = await Promise.all([
      friend.post(`${path}/attempt`, { data }),
      friend.post(`${path}/attempt`, { data }),
    ])
    expect(submissions.map((response) => response.status()).sort()).toEqual([200, 409])
    const accepted = await submissions.find((response) => response.ok())!.json()
    expect(accepted).toMatchObject({ correct: true, points: expect.any(Number) })
    expect((await (await host.get(path)).json()).scores).toContainEqual({
      name: 'Friend',
      points: accepted.points,
      self: false,
    })
  } finally {
    await host.dispose()
    await friend.dispose()
    await outsider.dispose()
  }
})

test('the production shell and a new lesson open offline after first visit', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
      )
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Learn it. Say it. Live it.' })).toBeVisible()
  await page.getByRole('link', { name: 'Try a lesson' }).click()
  await expect(page.getByRole('heading', { name: 'At the corner café' })).toBeVisible()
})

test('the production shell and session endpoint send their security and cache headers', async ({
  request,
}) => {
  const home = await request.get('/')
  expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  const session = await request.get('/api/session')
  expect(session.headers()['cache-control']).toBe('no-store')
  expect(await session.json()).toMatchObject({ enabled: true, ai: false, user: null })
})

test('production landing and local journal latency smoke check', async ({
  page,
  playwright,
  baseURL,
}, info) => {
  await page.addInitScript(() => {
    let shift = 0
    const observer = new PerformanceObserver((records) => {
      for (const entry of records.getEntries() as (PerformanceEntry & {
        hadRecentInput: boolean
        value: number
      })[]) {
        if (!entry.hadRecentInput) shift += entry.value
      }
    })
    observer.observe({ type: 'layout-shift', buffered: true })
    Object.defineProperty(window, 'seylunoLayoutShift', { get: () => shift })
  })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
  const landing = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
    return {
      loadMs: Math.round(navigation.loadEventEnd),
      layoutShift: (window as unknown as { seylunoLayoutShift: number }).seylunoLayoutShift,
    }
  })
  expect(landing.layoutShift).toBeLessThan(0.1)
  const start = performance.now()
  await page.getByRole('link', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { name: 'Make it your English' })).toBeVisible()
  const navigationMs = Math.round(performance.now() - start)
  const client = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'CF-Connecting-IP': '192.0.2.41' },
  })
  try {
    expect((await signUp(client, 'Performance fixture')).ok()).toBe(true)
    const readStart = performance.now()
    const session = await (await client.get('/api/session')).json()
    const journalReadMs = Math.round(performance.now() - readStart)
    expect(session.user).toBeTruthy()
    const writeStart = performance.now()
    expect(
      (
        await client.patch('/api/journal', {
          headers: { 'X-Seyluno-Account': session.user.id },
          data: {
            events: [
              {
                kind: 'lesson',
                lesson: 'corner-cafe',
                skills: ['v:usual'],
                id: randomUUID(),
                at: Date.now(),
              },
            ],
          },
        })
      ).ok(),
    ).toBe(true)
    const journalWriteMs = Math.round(performance.now() - writeStart)
    const metrics = { ...landing, navigationMs, journalReadMs, journalWriteMs }
    console.log('Local performance sample', metrics)
    await info.attach('loopback-performance.json', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    })
  } finally {
    await client.dispose()
  }
})
