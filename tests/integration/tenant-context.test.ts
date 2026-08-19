/**
 * Exercises the real withTenant() helper (src/db/tenant-context.ts), not just the raw
 * set_config mechanism - rls-isolation.test.ts proves the database-level guarantee; this proves
 * the application code that's supposed to invoke it correctly.
 */
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, expect, it } from "vitest";

import { coverageRequests } from "../../src/db/schema";
import { withTenant } from "../../src/db/tenant-context";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL (superuser) is required to run this test");
}

const superPool = new Pool({ connectionString: process.env.DATABASE_URL });
const superDb = drizzle(superPool);

const TENANT_A = "dddddddd-0000-0000-0000-000000000001";
const TENANT_B = "eeeeeeee-0000-0000-0000-000000000002";
const USER_A = "ffffffff-0000-0000-0000-000000000003";

afterEach(async () => {
  await superDb.execute(
    sql`TRUNCATE coverage_requests, memberships, audit_log, tenants, users CASCADE`,
  );
});

afterAll(async () => {
  await superPool.end();
});

it("withTenant scopes an insert and a read to the same tenant, invisible to another", async () => {
  await superDb.execute(sql`
    INSERT INTO tenants (id, name, slug) VALUES
      (${TENANT_A}, 'Tenant A', 'wt-tenant-a'),
      (${TENANT_B}, 'Tenant B', 'wt-tenant-b')
  `);
  await superDb.execute(
    sql`INSERT INTO users (id, email) VALUES (${USER_A}, 'wt-a@test.example')`,
  );

  await withTenant(TENANT_A, async (tx) => {
    await tx.insert(coverageRequests).values({
      tenantId: TENANT_A,
      createdByUserId: USER_A,
      procedureDescription: "colon capsule endoscopy",
      clinicalScenario: "positive FOBT",
    });
  });

  const asOwner = await withTenant(TENANT_A, (tx) =>
    tx.select().from(coverageRequests),
  );
  const asOther = await withTenant(TENANT_B, (tx) =>
    tx.select().from(coverageRequests),
  );

  expect(asOwner).toHaveLength(1);
  expect(asOther).toHaveLength(0);
});
