import { cleanup } from './cleanup'
import { createPool, databaseUrl } from './database'

try {
  const db = createPool(databaseUrl())
  try {
    const result = await cleanup(db)
    console.log(result ? JSON.stringify(result) : 'Another cleanup job is running.')
  } finally {
    await db.end()
  }
} catch (error) {
  console.error('Cleanup failed.', error instanceof Error && 'code' in error ? error.code : '')
  process.exitCode = 1
}
