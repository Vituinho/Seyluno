import { spawnSync } from 'node:child_process'

const result = spawnSync(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
  {
    env: {
      ...process.env,
      SEYLUNO_TEST_WORKER: '1',
      SEYLUNO_TEST_PORT: process.env.SEYLUNO_TEST_PORT ?? '8788',
    },
    stdio: 'inherit',
  },
)
process.exitCode = result.status ?? 1
