import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

mkdirSync('.wrangler', { recursive: true })
const data = process.env.SEYLUNO_TEST_STATE ?? mkdtempSync(path.join('.wrangler', 'e2e-'))
const port = process.env.SEYLUNO_TEST_PORT ?? '4173'
const envFile = path.join(data, '.env')
writeFileSync(
  envFile,
  `SEYLUNO_ORIGIN=http://127.0.0.1:${port}\nBETTER_AUTH_SECRET=${randomBytes(32).toString('hex')}\nSEYLUNO_MAIL_MODE=local\n`,
)
const args = ['node_modules/wrangler/bin/wrangler.js']
const env = {
  ...process.env,
  WRANGLER_SEND_METRICS: 'false',
  WRANGLER_LOG_PATH: path.join(data, 'logs'),
  CLOUDFLARE_INCLUDE_PROCESS_ENV: 'false',
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'true',
}
const run = (...options) => spawn(process.execPath, [...args, ...options], { env, stdio: 'inherit' })
const migration = run('d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', data)
migration.on('exit', (code) => {
  if (code !== 0) {
    process.exitCode = code ?? 1
    return
  }
  const worker = run(
    'dev',
    '--ip',
    '127.0.0.1',
    '--port',
    port,
    '--persist-to',
    data,
    '--env-file',
    envFile,
    '--var',
    'TUTOR_ENDPOINT:',
  )
  worker.on('exit', (code) => {
    process.exitCode = code ?? 0
  })
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => worker.kill(signal))
})
