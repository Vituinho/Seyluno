import { devices, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import {
  accountLink,
  createAccount,
  openTestDatabase,
  samplePassword,
  test,
  testEmail,
} from './account-fixture'
import { completeLesson } from '../complete-lesson'
import { words } from '../../src/domain/course'

const a1BattleAnswers: Record<string, string> = {
  'You eat soup with this.': 'spoon',
  'You open this to enter a room.': 'door',
  'A round fruit that can be red or green.': 'apple',
  'What you normally do at night in bed.': 'sleep',
  'The opposite of hot.': 'cold',
  'You wear this on your foot when you go outside.': 'shoe',
}

test('browser account onboarding, sign-out, login, and progress recovery', async ({ page }) => {
  const email = `${randomUUID()}@example.test`
  await page.goto('/#/account')
  await page.getByRole('link', { name: 'Create an account' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Casey')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send activation link' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  await page.goto(await accountLink(email, 'activate'))
  await page.getByLabel('New password', { exact: true }).fill(samplePassword)
  await page.getByLabel('Confirm new password').fill(samplePassword)
  await page.getByRole('button', { name: 'Save password' }).click()
  await expect(page.getByRole('heading', { name: 'Your password is ready' })).toBeVisible()
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(samplePassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today’s practice' })).toBeVisible()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  const synced = page.waitForResponse(
    (response) => response.url().endsWith('/api/journal') && response.ok(),
  )
  await completeLesson(page, 'corner-cafe')
  await synced
  await page.goto('/#/guessword/classic')
  await page.getByRole('button', { name: 'Start game' }).click()
  const definition = await page.locator('.round-prompt').textContent()
  const word = words.find((item) => item.definition === definition)!
  const gameSynced = page.waitForResponse(
    (response) => response.url().endsWith('/api/journal') && response.ok(),
  )
  await page.keyboard.type(word.text)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Correct answer', { exact: true })).toBeVisible()
  await gameSynced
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
  await expect(page.getByText('1 correct out of 1')).toBeVisible()
})

test('mailbox activation and recovery revoke sessions and consume the link', async ({
  playwright,
  baseURL,
}) => {
  const options = (ip: string) => ({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'CF-Connecting-IP': ip },
  })
  const owner = await playwright.request.newContext(options('192.0.2.51'))
  const otherDevice = await playwright.request.newContext(options('192.0.2.52'))
  const email = testEmail()
  const newPassword = 'New-local-test-password-51'
  try {
    const register = await owner.post('/api/auth/sign-up/email', { data: { name: 'Owner', email } })
    expect(register.status()).toBe(200)
    expect((await (await owner.get('/api/session')).json()).user).toBeNull()
    const activation = new URL(await accountLink(email, 'activate')).hash.split('/').at(-1)
    expect(
      (
        await owner.post('/api/auth/reset-password', {
          data: { token: activation, newPassword: samplePassword },
        })
      ).ok(),
    ).toBe(true)
    const login = { email, password: samplePassword }
    expect((await owner.post('/api/auth/sign-in/email', { data: login })).ok()).toBe(true)
    expect((await otherDevice.post('/api/auth/sign-in/email', { data: login })).ok()).toBe(true)
    const known = await owner.post('/api/auth/request-password-reset', { data: { email } })
    const unknown = await owner.post('/api/auth/request-password-reset', {
      data: { email: testEmail() },
    })
    expect(known.status()).toBe(200)
    expect(await known.json()).toEqual(await unknown.json())
    const recovery = new URL(await accountLink(email, 'recover')).hash.split('/').at(-1)
    const data = { token: recovery, newPassword }
    expect((await owner.post('/api/auth/reset-password', { data })).ok()).toBe(true)
    expect((await otherDevice.post('/api/auth/reset-password', { data })).status()).toBe(400)
    expect((await (await otherDevice.get('/api/session')).json()).user).toBeNull()
    expect((await owner.post('/api/auth/sign-in/email', { data: login })).status()).toBe(401)
    // Both clients share the loopback IP. Start a fresh rate-limit window for the final login.
    const db = openTestDatabase()
    try {
      await db.query('DELETE FROM "rateLimit"')
    } finally {
      await db.end()
    }
    expect(
      (await owner.post('/api/auth/sign-in/email', { data: { email, password: newPassword } })).ok(),
    ).toBe(true)
  } finally {
    await owner.dispose()
    await otherDevice.dispose()
  }
})

test('direct Node requests share the actual IP rate limit despite spoofed proxy headers', async ({
  request,
  baseURL,
}) => {
  const email = testEmail()
  const statuses = []
  for (let attempt = 1; attempt <= 4; attempt++) {
    const fakeIp = `192.0.2.${attempt}`
    const response = await request.post('/api/auth/sign-in/email', {
      headers: {
        Origin: baseURL!,
        'X-Real-IP': fakeIp,
        'X-Railway-Edge': 'fixture',
        'X-Forwarded-For': fakeIp,
        'X-Seyluno-Client-IP': fakeIp,
      },
      data: { email, password: samplePassword },
    })
    statuses.push(response.status())
  }
  expect(statuses).toEqual([401, 401, 401, 429])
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
    const { headers } = await createAccount(first, 'First')
    const { headers: secondHeaders } = await createAccount(second, 'Second')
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
    expect((await (await first.get('/api/journal', { headers })).json()).events).toHaveLength(1)
    expect(
      (await (await second.get('/api/journal', { headers: secondHeaders })).json()).events,
    ).toHaveLength(0)
    expect((await second.get('/api/journal', { headers })).status()).toBe(409)
    expect(
      (
        await first.patch('/api/journal', {
          headers: { Origin: 'https://unrelated.example' },
          data: { locale: 'pt-BR' },
        })
      ).status(),
    ).toBe(403)
    expect((await first.post('/api/auth/delete-user', { headers, data: {} })).status()).toBe(400)
    expect(
      (await first.post('/api/auth/delete-user', { headers, data: { password: samplePassword } })).ok(),
    ).toBe(true)
    expect((await (await first.get('/api/session')).json()).user).toBeNull()
    const db = openTestDatabase()
    try {
      const id = headers['X-Seyluno-Account']
      expect((await db.query('SELECT id FROM "user" WHERE id = $1', [id])).rows).toHaveLength(0)
      expect(
        (await db.query('SELECT id FROM learning_event WHERE user_id = $1', [id])).rows,
      ).toHaveLength(0)
    } finally {
      await db.end()
    }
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
    const { headers: hostHeaders } = await createAccount(host, 'Host')
    const { headers: friendHeaders } = await createAccount(friend, 'Friend')
    const { headers: outsiderHeaders } = await createAccount(outsider, 'Outsider')
    expect(
      (await outsider.post('/api/battles', { headers: hostHeaders, data: { level: 'A1' } })).status(),
    ).toBe(409)
    const rooms = await Promise.all([
      host.post('/api/battles', { headers: hostHeaders, data: { level: 'A1' } }),
      host.post('/api/battles', { headers: hostHeaders, data: { level: 'A1' } }),
    ])
    expect(rooms.map((response) => response.status()).sort()).toEqual([200, 201])
    const { code } = await rooms[0].json()
    expect(await rooms[1].json()).toEqual({ code })
    const path = `/api/battles/${code}`
    expect((await outsider.get(path, { headers: outsiderHeaders })).status()).toBe(404)
    expect((await host.post(`${path}/start`, { headers: hostHeaders, data: {} })).status()).toBe(409)
    expect(
      (await friend.post('/api/battles/join', { headers: friendHeaders, data: { code } })).ok(),
    ).toBe(true)
    expect((await host.post(`${path}/start`, { headers: hostHeaders, data: {} })).ok()).toBe(true)
    await expect
      .poll(async () => (await (await friend.get(path, { headers: friendHeaders })).json()).phase, {
        timeout: 9000,
      })
      .toBe('playing')
    const view = await (await friend.get(path, { headers: friendHeaders })).json()
    expect(view).toMatchObject({ round: 0, submitted: false, question: expect.any(String) })
    const data = { round: 0, answer: a1BattleAnswers[view.question] }
    const submissions = await Promise.all([
      friend.post(`${path}/attempt`, { headers: friendHeaders, data }),
      friend.post(`${path}/attempt`, { headers: friendHeaders, data }),
    ])
    expect(submissions.map((response) => response.status()).sort()).toEqual([200, 409])
    const accepted = await submissions.find((response) => response.ok())!.json()
    expect(accepted).toMatchObject({ correct: true, points: expect.any(Number) })
    expect((await (await host.get(path, { headers: hostHeaders })).json()).scores).toContainEqual({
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

test('desktop host and mobile guest play the same private word in the browser', async ({
  browser,
  baseURL,
}) => {
  const headers = (ip: string) => ({ Origin: baseURL!, 'CF-Connecting-IP': ip })
  const desktop = await browser.newContext({
    ...devices['Desktop Chrome'],
    baseURL,
    extraHTTPHeaders: headers('192.0.2.61'),
  })
  const mobile = await browser.newContext({
    ...devices['Pixel 7'],
    baseURL,
    extraHTTPHeaders: headers('192.0.2.62'),
  })
  try {
    await createAccount(desktop.request, 'Desktop host')
    await createAccount(mobile.request, 'Mobile friend')
    const host = await desktop.newPage()
    const guest = await mobile.newPage()
    await Promise.all([host.goto('/#/battles'), guest.goto('/#/battles')])
    await host.getByLabel('Room difficulty').selectOption('A1')
    await host.getByRole('button', { name: 'Create private room' }).click()
    const code = await host.locator('.battle-code').textContent()
    await guest.getByLabel('Room code').fill(code!)
    await guest.getByRole('button', { name: 'Join room' }).tap()
    await host.getByRole('button', { name: 'Start battle' }).click()
    await expect(guest.getByLabel('Your answer')).toBeVisible({ timeout: 15_000 })
    const clue = await guest.locator('.round-prompt').textContent()
    await expect(host.locator('.round-prompt')).toHaveText(clue!)
    await guest.getByLabel('Your answer').fill(a1BattleAnswers[clue!])
    await guest.getByRole('button', { name: 'Submit answer' }).tap()
    await expect(guest.getByText(/Correct · \+/)).toBeVisible()
    await expect(host.getByText(/Mobile friend · [1-9]\d*/)).toBeVisible({ timeout: 8000 })
  } finally {
    await desktop.close()
    await mobile.close()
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
  expect(await (await request.get('/healthz')).json()).toEqual({ status: 'ok' })
  expect((await request.get('/sw.js')).headers()['cache-control']).toBe('no-cache')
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
    const { headers } = await createAccount(client, 'Performance fixture')
    const readStart = performance.now()
    const journal = await (await client.get('/api/journal', { headers })).json()
    const journalReadMs = Math.round(performance.now() - readStart)
    expect(journal.events).toEqual([])
    const writeStart = performance.now()
    expect(
      (
        await client.patch('/api/journal', {
          headers,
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
