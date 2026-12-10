import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { withTransaction } from "./db";
import { stateSchema } from "./yard-model";
import type { YardState } from "./yard-model";

const empty = (): YardState => ({
  users: [],
  businesses: [],
  listings: [],
  requests: [],
  sessions: [],
  tokens: [],
  notifications: [],
  attempts: {},
  emailJobs: [],
});
// Serialize local development writes across hot reloads. Production uses a database row lock.
const queue = globalThis as typeof globalThis & { yardWriteQueue?: Promise<unknown> };
export async function transact<T>(work: (state: YardState) => T | Promise<T>): Promise<T> {
  if (process.env.DATABASE_URL) {
    return withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(792381)");
      await client.query(
        "CREATE TABLE IF NOT EXISTS yard_workspace (id INTEGER PRIMARY KEY, data JSONB NOT NULL)",
      );
      await client.query(
        "INSERT INTO yard_workspace (id, data) VALUES (1, $1::jsonb) ON CONFLICT DO NOTHING",
        [JSON.stringify(empty())],
      );
      const result = await client.query<{ data: unknown }>(
        "SELECT data FROM yard_workspace WHERE id = 1 FOR UPDATE",
      );
      const state = stateSchema.parse(result.rows[0].data);
      const value = await work(state);
      await client.query("UPDATE yard_workspace SET data = $1::jsonb WHERE id = 1", [
        JSON.stringify(state),
      ]);
      return value;
    });
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is required for persistent Yard accounts and requests.");
  }
  const file = path.join(
    process.env.YARD_DATA_DIR || path.join(process.cwd(), ".data"),
    "workspace.json",
  );
  const operation = (queue.yardWriteQueue ?? Promise.resolve())
    .catch(() => {})
    .then(async () => {
      let state: YardState;
      try {
        state = stateSchema.parse(JSON.parse(await readFile(file, "utf8")));
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") {
          state = empty();
        } else {
          throw error;
        }
      }
      const result = await work(state);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
      await rename(file + ".tmp", file);
      return result;
    });
  queue.yardWriteQueue = operation;
  return operation;
}
