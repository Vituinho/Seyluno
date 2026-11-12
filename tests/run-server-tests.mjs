import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import pg from 'pg'

const source = process.env.SEYLUNO_TEST_DATABASE_URL
const url = new URL(source ?? '')
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.search || url.hash)
  throw new Error(
    'SEYLUNO_TEST_DATABASE_URL must be a dedicated loopback PostgreSQL URL without options.',
  )
const database = new pg.Pool({ connectionString: source, connectionTimeoutMillis: 5000 })
const schema = `test_${randomBytes(10).toString('hex')}`
const port = process.env.SEYLUNO_TEST_PORT ?? '8788'
const env = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  TEMP: process.env.TEMP,
  USERPROFILE: process.env.USERPROFILE,
  LOCALAPPDATA: process.env.LOCALAPPDATA,
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.startsWith('SEYLUNO_SCREENSHOT_')),
  ),
  SEYLUNO_BROWSER_CHANNEL: process.env.SEYLUNO_BROWSER_CHANNEL,
  SEYLUNO_TEST_SERVER: '1',
  SEYLUNO_TEST_SCHEMA: schema,
  SEYLUNO_TEST_DATABASE_URL: source,
  SEYLUNO_TEST_PORT: port,
  PORT: port,
  HOST: '127.0.0.1',
  DATABASE_URL: source,
  PGOPTIONS: `-c search_path=${schema}`,
  SEYLUNO_ENV: 'local',
  SEYLUNO_ORIGIN: `http://127.0.0.1:${port}`,
  SEYLUNO_MAIL_MODE: 'local',
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
}

let created = false
try {
  await database.query(`CREATE SCHEMA "${schema}"`)
  created = true
  for (const args of [
    ['dist-server/migrate.js'],
    ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
  ]) {
    const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' })
    process.exitCode = result.status ?? 1
    if (process.exitCode) break
  }
} finally {
  try {
    if (created) await database.query(`DROP SCHEMA "${schema}" CASCADE`)
  } finally {
    await database.end()
  }
}
