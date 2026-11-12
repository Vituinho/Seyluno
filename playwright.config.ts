import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.SEYLUNO_TEST_PORT ?? 4173)
const baseURL = `http://127.0.0.1:${port}`
const server = process.env.SEYLUNO_TEST_SERVER === '1'

export default defineConfig({
  testDir: server ? './tests/server' : './tests/browser',
  outputDir: `./test-results/${server ? 'server' : 'browser'}-${port}`,
  workers: server ? 1 : 2,
  timeout: 45_000,
  use: {
    baseURL,
    channel: process.env.SEYLUNO_BROWSER_CHANNEL || undefined,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: server ? 'node dist-server/start.js' : `npm run dev -- --port ${port} --strictPort`,
    url: server ? `${baseURL}/healthz` : baseURL,
    reuseExistingServer: false,
  },
  projects: server
    ? [{ name: 'server', use: { ...devices['Desktop Chrome'] } }]
    : [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        { name: 'mobile', use: { ...devices['Pixel 7'] } },
      ],
})
