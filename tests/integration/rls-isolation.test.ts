/**
 * Proves ADR 0001's actual guarantee, not just that queries return the right shape. Connects as
 * app_user - the real, non-superuser, NOBYPASSRLS role the app uses in every environment (see
 * db-init/01-app-role.sql) - never as the superuser, which would make every assertion here
 * vacuous no matter what the policies say.
 */
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, describe, expect, it } from "vitest";

import { coverageRequests, tenants, users } from "../../src/db/schema";

if (!process.env.APP_DATABASE_URL) {
  throw new Error("APP_DATABASE_URL is required to run this test");
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL (superuser) is required to run this test");
}

const appPool = new Pool({ connectionString: process.env.APP_DATABASE_URL });
const appDb = drizzle(appPool, {
  schema: { coverageRequests, tenants, users },
});

const superPool = new Pool({ connectionString: process.env.DATABASE_URL });
const superDb = drizzle(superPool);

const TENANT_A = "aaaaaaaa-0000-0000-0000-000000000001";
const TENANT_B = "bbbbbbbb-0000-0000-0000-000000000002";
const USER_A = "cccccccc-0000-0000-0000-000000000003";

async function seedTenantAWithOneRequest() {
  await superDb.execute(sql`
    INSERT INTO tenants (id, name, slug) VALUES
      (${TENANT_A}, 'Tenant A', 'tenant-a-test'),
      (${TENANT_B}, 'Tenant B', 'tenant-b-test')
  `);
  await superDb.execute(sql`
    INSERT INTO users (id, email) VALUES (${USER_A}, 'a@test.example')
  `);
  await appDb.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.tenant_id', ${TENANT_A}, true)`,
    );
    await tx.insert(coverageRequests).values({
      tenantId: TENANT_A,
      createdByUserId: USER_A,
      procedureDescription: "HBO therapy",
      clinicalScenario: "diabetic wound, Wagner grade III",
    });
  });
}

async function countVisibleAs(tenantId: string): Promise<number> {
  return appDb.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.tenant_id', ${tenantId}, true)`,
    );
    const rows = await tx.select().from(coverageRequests);
    return rows.length;
  });
}

afterEach(async () => {
  // Superuser cleanup: app_user's own DELETE would itself be RLS-filtered, and a leftover
  // app.tenant_id session var from set_config(..., true) doesn't survive past its transaction
  // anyway (SET LOCAL semantics), so no session cleanup is needed between tests.
  await superDb.execute(
    sql`TRUNCATE coverage_requests, memberships, audit_log, tenants, users CASCADE`,
  );
});

afterAll(async () => {
  await appPool.end();
  await superPool.end();
});

describe("row-level tenant isolation (ADR 0001)", () => {
  it("a tenant cannot see another tenant's coverage requests", async () => {
    await seedTenantAWithOneRequest();

    expect(await countVisibleAs(TENANT_B)).toBe(0);
    expect(await countVisibleAs(TENANT_A)).toBe(1);
  });

  it("fails closed with no tenant context set at all, rather than returning every row", async () => {
    await seedTenantAWithOneRequest();

    const rows = await appDb.transaction(async (tx) => {
      // Deliberately no set_config call - current_setting('app.tenant_id', true) returns NULL,
      // and tenant_id = NULL is never true, so this must return zero rows, not every row.
      return tx.select().from(coverageRequests);
    });

    expect(rows).toHaveLength(0);
  });

  it("would fail without the RLS policy - proving this suite can actually detect a regression", async () => {
    await seedTenantAWithOneRequest();

    await superDb.execute(
      sql`ALTER TABLE coverage_requests DISABLE ROW LEVEL SECURITY`,
    );
    try {
      // Same query as the first test, same tenant B context - now returns tenant A's row, because
      // the only thing standing between them was the policy this test suite exists to guard.
      const visibleWithoutRls = await countVisibleAs(TENANT_B);
      expect(visibleWithoutRls).toBe(1);
    } finally {
      await superDb.execute(
        sql`ALTER TABLE coverage_requests ENABLE ROW LEVEL SECURITY`,
      );
    }
  });
});
