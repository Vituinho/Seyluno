import { z } from 'zod'
import { transaction } from './database'
import type { Bindings } from './types'

export const accountLinkSeconds = 30 * 60
const email = z.email().max(254)

export function resendTransport(key: string | undefined): Bindings['ACCOUNT_EMAIL'] {
  if (!key?.trim()) return undefined
  return {
    async send(message) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(6_500),
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify(message),
      })
      await response.body?.cancel()
      if (!response.ok) throw new Error(`Account email provider returned ${response.status}.`)
    },
  }
}

function stagingRecipients(env: Bindings) {
  const recipients = (env.SEYLUNO_TEST_EMAILS ?? '')
    .split(',')
    .map((address) => address.trim().toLowerCase())
  return recipients.length <= 20 && recipients.every((address) => email.safeParse(address).success)
    ? new Set(recipients)
    : null
}

export function accountRecipientAllowed(env: Bindings, address: string) {
  return env.SEYLUNO_ENV !== 'staging' || stagingRecipients(env)?.has(address.toLowerCase()) === true
}

export function accountMail(env: Bindings, origin: URL) {
  if (env.SEYLUNO_MAIL_MODE === 'disabled') return null
  const local = origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)
  const staging = env.SEYLUNO_ENV === 'staging'
  const recipients = staging ? stagingRecipients(env) : null
  if (staging && (origin.protocol !== 'https:' || env.SEYLUNO_MAIL_MODE !== 'staging' || !recipients))
    return null
  const useOutbox = !staging && local && env.SEYLUNO_MAIL_MODE === 'local'
  if (!useOutbox && (local || !env.ACCOUNT_EMAIL || !email.safeParse(env.SEYLUNO_MAIL_FROM).success))
    return null
  if (!staging && !useOutbox && env.SEYLUNO_MAIL_MODE !== 'provider') return null

  return async (recipient: string, token: string, verified: boolean) => {
    if (staging && !recipients?.has(recipient.toLowerCase())) return
    const purpose = verified ? 'recover' : 'activate'
    const url = new URL(`/#/account/${purpose}/${encodeURIComponent(token)}`, origin).href
    if (useOutbox) {
      const now = Date.now()
      await transaction(env.DB, async (client) => {
        await client.query('DELETE FROM local_account_mail WHERE expires_at <= $1', [now])
        await client.query(
          `
          INSERT INTO local_account_mail(id, recipient, purpose, url, created_at, expires_at)
          VALUES ($1, $2, $3, $4, $5, $6)
        `,
          [crypto.randomUUID(), recipient, purpose, url, now, now + accountLinkSeconds * 1000],
        )
      })
      return
    }
    const subject = verified ? 'Reset your Seyluno password' : 'Activate your Seyluno account'
    await env.ACCOUNT_EMAIL!.send({
      from: env.SEYLUNO_MAIL_FROM!,
      to: recipient,
      subject,
      text: `${subject}\n\n${url}\n\nThis link expires in 30 minutes. If you did not request this email, you can ignore it.\n\nEste link expira em 30 minutos. Se você não solicitou este e-mail, ignore esta mensagem.`,
    })
  }
}
