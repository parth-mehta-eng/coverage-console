import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { db } from "./client";
import type * as schema from "./schema";

type Tx = NodePgDatabase<typeof schema>;

/**
 * Every tenant-scoped query runs inside this. Opens a transaction, sets app.tenant_id for that
 * transaction only (SET LOCAL, not SET - a pooled connection must not carry tenant context into
 * the next unrelated request), and hands the caller a transaction-bound client to query with.
 *
 * set_config(...) rather than `SET LOCAL app.tenant_id = ${tenantId}`: the SET command's value
 * position doesn't take a bound parameter, so string-interpolating tenantId there would be a
 * SQL-injection surface. set_config is an ordinary function call and takes $1 like any other
 * query - see ADR 0001.
 */
export async function withTenant<T>(
  tenantId: string,
  callback: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.tenant_id', ${tenantId}, true)`,
    );
    return callback(tx as Tx);
  });
}
