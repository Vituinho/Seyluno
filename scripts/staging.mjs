import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const example = 'wrangler.staging.example.json'
const actual = 'wrangler.staging.json'
const template = process.argv.includes('--template')
const dryRun = process.argv[2] === 'dry-run'
const path = template ? example : actual
const requireSetting = (condition, message) => {
  if (!condition) throw new Error(message)
}

function validate(config, local) {
  const vars = config.vars ?? {}
  const origin = new URL(vars.SEYLUNO_ORIGIN)
  const [route] = config.routes ?? []
  const [database] = config.d1_databases ?? []
  requireSetting(
    config.name === 'seyluno-staging' && vars.SEYLUNO_ENV === 'staging',
    'Use the dedicated staging Worker.',
  )
  requireSetting(
    config.workers_dev === false && config.preview_urls === false,
    'Disable workers.dev and preview URLs for staging.',
  )
  requireSetting(
    origin.protocol === 'https:' &&
      origin.origin === vars.SEYLUNO_ORIGIN &&
      origin.hostname.startsWith('staging.') &&
      !origin.port,
    'Use an exact HTTPS staging hostname.',
  )
  requireSetting(local || !origin.hostname.endsWith('.example'), 'Replace the example staging hostname.')
  requireSetting(
    config.routes?.length === 1 && route?.custom_domain === true && route?.pattern === origin.hostname,
    'Use one custom domain matching SEYLUNO_ORIGIN.',
  )
  requireSetting(
    config.d1_databases?.length === 1 &&
      database.binding === 'DB' &&
      database.database_name === 'seyluno-staging' &&
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu.test(database.database_id) &&
      !database.remote &&
      (local || !database.database_id.startsWith('00000000-0000-')),
    'Set the dedicated staging D1 ID and keep its remote development binding disabled.',
  )
  requireSetting(
    local || /^[a-f0-9]{32}$/iu.test(config.account_id ?? ''),
    'Set the intended Cloudflare account_id.',
  )
  requireSetting(
    !('BETTER_AUTH_SECRET' in vars) && !('TUTOR_API_KEY' in vars),
    'Use Worker secrets for credentials.',
  )
  requireSetting(!config.env, 'Use the standalone staging configuration.')

  if (vars.SEYLUNO_MAIL_MODE === 'disabled') {
    requireSetting(!config.send_email?.length, 'Remove the mail binding while staging mail is disabled.')
  } else {
    const addresses = (vars.SEYLUNO_TEST_EMAILS ?? '')
      .split(',')
      .map((address) => address.trim().toLowerCase())
    const [binding] = config.send_email ?? []
    const destinations =
      binding?.allowed_destination_addresses?.map((address) => address.toLowerCase()) ?? []
    requireSetting(
      vars.SEYLUNO_MAIL_MODE === 'staging' &&
        config.send_email?.length === 1 &&
        binding?.name === 'ACCOUNT_EMAIL' &&
        !binding.destination_address &&
        typeof vars.SEYLUNO_MAIL_FROM === 'string' &&
        addresses.length <= 20 &&
        new Set(addresses).size === addresses.length &&
        addresses.every(
          (address) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(address) && destinations.includes(address),
        ) &&
        destinations.length === addresses.length,
      'Staging mail requires one ACCOUNT_EMAIL binding restricted to the exact test-recipient allowlist.',
    )
  }
}

try {
  requireSetting(
    (process.argv[2] === 'check' || dryRun) && (!template || dryRun),
    'Use check or dry-run. --template is only for dry-run.',
  )
  const config = JSON.parse(readFileSync(path, 'utf8'))
  validate(config, template)
  console.log(`Staging configuration validated (${path})`)
  if (dryRun) {
    const result = spawnSync(
      process.execPath,
      [
        'node_modules/wrangler/bin/wrangler.js',
        'deploy',
        '--config',
        path,
        '--dry-run',
        '--outdir',
        '.wrangler/staging-dry-run',
      ],
      {
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: '.wrangler/logs' },
        stdio: 'inherit',
      },
    )
    process.exitCode = result.status ?? 1
  }
} catch (error) {
  const message =
    error.code === 'ENOENT'
      ? `Missing ${path}. See docs/DEPLOYMENT.md for staging setup.`
      : error instanceof SyntaxError || error instanceof TypeError
        ? 'Check that the staging file is valid JSON and contains a valid HTTPS origin.'
        : error.message
  console.error(message)
  process.exitCode = 1
}
