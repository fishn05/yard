import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

async function resolveDatabaseUrl(rootDir) {
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }

  for (const filename of [".env.local", ".env"]) {
    try {
      const content = await fs.readFile(path.join(rootDir, filename), "utf8");
      for (const rawLine of content.split(/\r?\n/u)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) {
          continue;
        }
        const match = /^DATABASE_URL\s*=\s*(.+)$/u.exec(line);
        if (!match) {
          continue;
        }
        let value = match[1].trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (value) {
          return value;
        }
      }
    } catch {
      // Ignore missing env files and check the next candidate.
    }
  }

  return null;
}

const rootDir = process.cwd();
const connectionString = await resolveDatabaseUrl(rootDir);
if (!connectionString) {
  process.stderr.write(
    "DATABASE_URL is not set in the environment, .env.local, or .env.\n",
  );
  process.exit(1);
}

const pool = new Pool({ connectionString });
const schemaSql = await fs.readFile(
  path.join(rootDir, "db", "schema.sql"),
  "utf8",
);
const seedSql = await fs.readFile(
  path.join(rootDir, "db", "seed.sql"),
  "utf8",
);

const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query(schemaSql);
  await client.query(seedSql);
  await client.query("COMMIT");
  process.stdout.write("Database schema and seed applied successfully.\n");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Database setup failed: ${message}\n`);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
