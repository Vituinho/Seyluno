import type { Bindings } from './types'

export const accountLinkSeconds = 30 * 60

export function accountMail(env: Bindings, origin: URL) {
  const local = origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)
  const useOutbox = local && env.SEYLUNO_MAIL_MODE === 'local'
  if (!useOutbox && (local || !env.ACCOUNT_EMAIL || !env.SEYLUNO_MAIL_FROM)) return null

  return async (recipient: string, token: string, verified: boolean) => {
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
