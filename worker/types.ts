import type { D1Database } from '@cloudflare/workers-types'

export interface Bindings {
  DB: D1Database
  SEYLUNO_ENV?: string
  SEYLUNO_ORIGIN?: string
  BETTER_AUTH_SECRET?: string
  SEYLUNO_MAIL_MODE?: string
  SEYLUNO_MAIL_FROM?: string
  SEYLUNO_TEST_EMAILS?: string
  ACCOUNT_EMAIL?: {
    send(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>
  }
  TUTOR_ENDPOINT?: string
  TUTOR_API_KEY?: string
  TUTOR_MODEL?: string
}

export type WorkerEnv = {
  Bindings: Bindings
  Variables: { user: { id: string; name: string; email: string } }
}
