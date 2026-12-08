import { Pool } from "pg";
import type { PoolClient, QueryResult, QueryResultRow } from "pg";

const globalForPg = globalThis as typeof globalThis & {
  __yardPgPool?: Pool;
};

/**
 * Returns the singleton PostgreSQL connection pool, reusing it across Next.js
 * dev module reloads via `globalThis`.
 */
export function getPool(): Pool {
  if (globalForPg.__yardPgPool) {
    return globalForPg.__yardPgPool;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5000,
  });

  if (process.env.NODE_ENV !== "production") {
    globalForPg.__yardPgPool = pool;
  }

  return pool;
}

/**
 * Executes a parameterized SQL query against the shared PostgreSQL pool.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: ReadonlyArray<unknown>,
): Promise<QueryResult<T>> {
  const pool = getPool();
  if (params === undefined) {
    return pool.query<T>(text);
  }
  return pool.query<T>(text, [...params]);
}

/**
 * Runs a callback inside a PostgreSQL `BEGIN ... COMMIT` transaction,
 * rolling back automatically if the callback throws.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original error if rollback also fails.
    }
    throw error;
  } finally {
    client.release();
  }
}
