import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

// Deliberately APP_DATABASE_URL, never DATABASE_URL: the latter is the migration-time superuser
// role, which bypasses row-level security unconditionally. The app must never hold that
// connection string at runtime, in any environment. See ADR 0001 and db-init/01-app-role.sql.
if (!process.env.APP_DATABASE_URL) {
  throw new Error("APP_DATABASE_URL is required");
}

const pool = new Pool({ connectionString: process.env.APP_DATABASE_URL });

/**
 * The unscoped client. Only for genuinely tenant-independent reads: looking a user up by email
 * during auth, before we know which tenant they're acting as. Every tenant-scoped query goes
 * through withTenant() in tenant-context.ts instead - see ADR 0001.
 */
export const db = drizzle(pool, { schema });

export type Db = typeof db;
