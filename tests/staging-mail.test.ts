import { expect, it, vi } from 'vitest'
import { accountMail, accountRecipientAllowed } from '../worker/mail'
import type { Bindings } from '../worker/types'

const staging = new URL('https://staging.seyluno.example')
const send = vi.fn()
const env: Bindings = {
  DB: {} as Bindings['DB'],
  SEYLUNO_ENV: 'staging',
  SEYLUNO_MAIL_MODE: 'staging',
  SEYLUNO_TEST_EMAILS: 'tester@example.test',
  SEYLUNO_MAIL_FROM: 'staging@example.test',
  ACCOUNT_EMAIL: { send },
}

it('fails closed without staging mail settings and rejects the loopback outbox in staging', () => {
  expect(accountMail({ ...env, SEYLUNO_MAIL_MODE: 'disabled' }, staging)).toBeNull()
  expect(accountMail({ ...env, SEYLUNO_TEST_EMAILS: '' }, staging)).toBeNull()
  expect(
    accountMail({ ...env, SEYLUNO_MAIL_MODE: 'local' }, new URL('http://127.0.0.1:8787')),
  ).toBeNull()
})

it('sends only to an allowlisted tester with the staging origin in the link', async () => {
  const deliver = accountMail(env, staging)!
  expect(accountRecipientAllowed(env, 'other@example.test')).toBe(false)
  await deliver('other@example.test', 'fixture-token', false)
  expect(send).not.toHaveBeenCalled()
  expect(accountRecipientAllowed(env, 'TESTER@example.test')).toBe(true)
  await deliver('tester@example.test', 'fixture-token', false)
  expect(send).toHaveBeenCalledOnce()
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      to: 'tester@example.test',
      text: expect.stringContaining('https://staging.seyluno.example/#/account/activate/fixture-token'),
    }),
  )
})
