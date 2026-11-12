import { z } from 'zod'
import type { Bindings } from './types'

export const accountLinkSeconds = 30 * 60
const email = z.email().max(254)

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
  if (!useOutbox && (local || !env.ACCOUNT_EMAIL || !env.SEYLUNO_MAIL_FROM)) return null

  return async (recipient: string, token: string, verified: boolean) => {
    if (staging && !recipients?.has(recipient.toLowerCase())) return
    const purpose = verified ? 'recover' : 'activate'
    const url = new URL(`/#/account/${purpose}/${encodeURIComponent(token)}`, origin).href
    if (useOutbox) {
      const now = Date.now()
      await env.DB.batch([
        env.DB.prepare('DELETE FROM local_account_mail WHERE expires_at <= ?').bind(now),
        env.DB.prepare(
          `
          INSERT INTO local_account_mail(id, recipient, purpose, url, created_at, expires_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        ).bind(crypto.randomUUID(), recipient, purpose, url, now, now + accountLinkSeconds * 1000),
      ])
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
