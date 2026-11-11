import type { D1Database } from '@cloudflare/workers-types'

export interface Bindings {
  DB: D1Database
  SEYLUNO_ORIGIN?: string
  BETTER_AUTH_SECRET?: string
  TUTOR_ENDPOINT?: string
  TUTOR_API_KEY?: string
  TUTOR_MODEL?: string
}

export type WorkerEnv = {
  Bindings: Bindings
  Variables: { user: { id: string; name: string; email: string } }
}
