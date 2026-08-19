/**
 * Tests get their own database, never the one `npm run dev` / `npm run db:seed` write real data
 * into - both would otherwise point at the same local Postgres and database name. That gap was
 * live: running this test suite against the dev database truncated the seeded demo tenant/user
 * mid-session, breaking a login that had just been verified working. Same class of bug as
 * coverage-copilot's ADR 0003, just not yet applied here when this suite was first written.
 *
 * Runs once per test file (a vitest setupFiles limitation, not a globalSetup) - idempotent, so
 * the repeated CREATE DATABASE IF NOT EXISTS / default-privilege grants across files cost a few
 * extra round-trips, not correctness. fileParallelism: false (vitest.config.mts) means these
 * never race each other.
 */
import path from "node:path";

import { config } from "dotenv";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";

config({ path: ".env.local" });

function testDatabaseUrl(url: string): string {
  const parsed = new URL(url);
  parsed.pathname = `${parsed.pathname}_test`;
  return parsed.toString();
}

async function ensureDatabaseExists(
  superuserUrl: string,
  testUrl: string,
): Promise<void> {
  const targetDbName = new URL(testUrl).pathname.replace(/^\//, "");
  const admin = new URL(superuserUrl);
  admin.pathname = "/postgres";

  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rows } = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [targetDbName],
    );
    if (rows.length === 0) {
      // CREATE DATABASE can't run inside a transaction and doesn't take a bound parameter for
      // the name - targetDbName comes from our own env-derived URL, not external input.
      await client.query(`CREATE DATABASE "${targetDbName}"`);
    }
  } finally {
    await client.end();
  }
}

async function grantAppUserAccess(superuserTestUrl: string): Promise<void> {
  const client = new Client({ connectionString: superuserTestUrl });
  await client.connect();
  try {
    // Mirrors db-init/01-app-role.sql, scoped to this database. app_user itself is a cluster-wide
    // role (already created against the dev database) - only the per-database grants need
    // repeating here. Order matters: default privileges must be set before migrate() creates any
    // tables, or the grant wouldn't apply to them.
    await client.query("GRANT CONNECT ON DATABASE console_test TO app_user");
    await client.query("GRANT USAGE ON SCHEMA public TO app_user");
    await client.query(
      "ALTER DEFAULT PRIVILEGES FOR ROLE console IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user",
    );
  } finally {
    await client.end();
  }
}

if (!process.env.DATABASE_URL || !process.env.APP_DATABASE_URL) {
  throw new Error("DATABASE_URL and APP_DATABASE_URL are required");
}

const testSuperuserUrl = testDatabaseUrl(process.env.DATABASE_URL);
const testAppUrl = testDatabaseUrl(process.env.APP_DATABASE_URL);

try {
  await ensureDatabaseExists(process.env.DATABASE_URL, testSuperuserUrl);
  await grantAppUserAccess(testSuperuserUrl);

  const migrationClient = new Client({ connectionString: testSuperuserUrl });
  await migrationClient.connect();
  await migrate(drizzle(migrationClient), {
    migrationsFolder: path.resolve(process.cwd(), "drizzle"),
  });
  await migrationClient.end();
} catch (error) {
  console.error(
    `Skipping DB-backed tests: could not provision ${testSuperuserUrl}`,
    error,
  );
}

// Every test file (and src/db/client.ts, which several tests import indirectly) reads these
// directly from process.env - overriding them here is what actually redirects tests away from
// the dev database, for the lifetime of this test file's process.
process.env.DATABASE_URL = testSuperuserUrl;
process.env.APP_DATABASE_URL = testAppUrl;
