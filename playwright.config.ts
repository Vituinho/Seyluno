import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.SEYLUNO_TEST_PORT ?? 4173)
const baseURL = `http://127.0.0.1:${port}`
const worker = process.env.SEYLUNO_TEST_WORKER === '1'

export default defineConfig({
  testDir: worker ? './tests/worker' : './tests/browser',
  outputDir: worker ? './test-results/worker' : './test-results/browser',
  use: {
    baseURL,
    channel: process.env.SEYLUNO_BROWSER_CHANNEL || undefined,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: worker ? 'node tests/start-worker.mjs' : `npm run dev -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: worker
    ? [{ name: 'worker', use: { ...devices['Desktop Chrome'] } }]
    : [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        { name: 'mobile', use: { ...devices['Pixel 7'] } },
      ],
})
