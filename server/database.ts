import pg, { type Pool, type PoolClient } from 'pg'

export function databaseUrl(env = process.env) {
  const connection = env.DATABASE_URL
  if (!connection) throw new Error('Set DATABASE_URL.')
  const url = new URL(connection)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname.slice(1))
    throw new Error('DATABASE_URL must identify a PostgreSQL database.')
  if (env.RAILWAY_ENVIRONMENT_NAME) {
    if (
      !['staging', 'production'].includes(env.SEYLUNO_ENV ?? '') ||
      env.RAILWAY_ENVIRONMENT_NAME !== env.SEYLUNO_ENV ||
      !url.hostname.endsWith('.railway.internal')
    )
      throw new Error('Use the matching Railway environment and its private PostgreSQL URL.')
  }
  return connection
}

export function createPool(
  connectionString: string,
  options?: { searchPath?: string; migration?: boolean },
) {
  const searchPath = options?.searchPath
  if (searchPath && !/^[a-z][a-z0-9_]{0,62}$/u.test(searchPath))
    throw new Error('Invalid database schema.')
  const pool = new pg.Pool({
    connectionString,
    max: options?.migration ? 1 : 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: options?.migration ? 120_000 : 10_000,
    ...(searchPath ? { options: `-c search_path=${searchPath}` } : {}),
    types: {
      getTypeParser(id, format) {
        if (id !== pg.types.builtins.INT8 || format === 'binary')
          return pg.types.getTypeParser(id, format)
        return (value: string) => {
          const number = Number(value)
          if (!Number.isSafeInteger(number)) throw new Error('Integer exceeds JavaScript precision.')
          return number
        }
      },
    },
  })
  pool.on('error', () => console.error('An idle PostgreSQL connection failed.'))
  return pool
}

export async function transaction<T>(
  db: Pool,
  work: (client: PoolClient) => Promise<T>,
  snapshot = false,
): Promise<T> {
  const client = await db.connect()
  let discard: Error | undefined
  try {
    await client.query(snapshot ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      discard = new Error('Could not roll back the database connection.')
    }
    throw error
  } finally {
    client.release(discard)
  }
}

export function violates(error: unknown, constraint: string) {
  return error instanceof pg.DatabaseError && error.code === '23514' && error.constraint === constraint
}
