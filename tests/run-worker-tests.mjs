import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'

mkdirSync('.wrangler', { recursive: true })
const state = mkdtempSync(join('.wrangler', 'e2e-'))

const result = spawnSync(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
  {
    env: {
      ...process.env,
      SEYLUNO_TEST_WORKER: '1',
      SEYLUNO_TEST_STATE: state,
      SEYLUNO_TEST_PORT: process.env.SEYLUNO_TEST_PORT ?? '8788',
    },
    stdio: 'inherit',
  },
)
process.exitCode = result.status ?? 1
