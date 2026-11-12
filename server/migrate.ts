import { createPool, databaseUrl } from './database'
import { migrate } from './migrations'

try {
  const db = createPool(databaseUrl(), { migration: true })
  try {
    const applied = await migrate(db)
    console.log(applied.length ? `Applied ${applied.join(', ')}` : 'PostgreSQL is up to date.')
  } finally {
    await db.end()
  }
} catch (error) {
  console.error(
    'PostgreSQL migration failed.',
    error instanceof Error && 'code' in error ? error.code : '',
  )
  process.exitCode = 1
}
