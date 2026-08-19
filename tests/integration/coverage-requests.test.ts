import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, expect, it } from "vitest";

import {
  createCoverageRequest,
  listAuditLog,
  listCoverageRequests,
} from "../../src/lib/coverage-requests";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL (superuser) is required to run this test");
}

const superPool = new Pool({ connectionString: process.env.DATABASE_URL });
const superDb = drizzle(superPool);

const TENANT_ID = "11111111-2222-0000-0000-000000000001";
const USER_ID = "22222222-3333-0000-0000-000000000002";

afterEach(async () => {
  await superDb.execute(
    sql`TRUNCATE coverage_requests, memberships, audit_log, tenants, users CASCADE`,
  );
});

afterAll(async () => {
  await superPool.end();
});

async function seedTenantAndUser(): Promise<void> {
  await superDb.execute(
    sql`INSERT INTO tenants (id, name, slug) VALUES (${TENANT_ID}, 'CR Test Tenant', 'cr-test')`,
  );
  await superDb.execute(
    sql`INSERT INTO users (id, email) VALUES (${USER_ID}, 'cr-test@test.example')`,
  );
}

it("createCoverageRequest writes both the request and its audit log entry", async () => {
  await seedTenantAndUser();

  await createCoverageRequest({
    tenantId: TENANT_ID,
    createdByUserId: USER_ID,
    procedureDescription: "Colon capsule endoscopy",
    clinicalScenario: "Positive FOBT",
  });

  const requests = await listCoverageRequests(TENANT_ID);
  const audit = await listAuditLog(TENANT_ID);

  expect(requests).toHaveLength(1);
  expect(requests[0]?.procedureDescription).toBe("Colon capsule endoscopy");

  expect(audit).toHaveLength(1);
  expect(audit[0]?.action).toBe("coverage_request.created");
  expect(audit[0]?.actorUserId).toBe(USER_ID);
});

it("a fresh coverage request has no retrieval result yet", async () => {
  await seedTenantAndUser();

  await createCoverageRequest({
    tenantId: TENANT_ID,
    createdByUserId: USER_ID,
    procedureDescription: "HBO therapy",
    clinicalScenario: "Diabetic wound, Wagner grade III",
  });

  const [request] = await listCoverageRequests(TENANT_ID);
  // coverage-copilot doesn't expose a retrieval endpoint yet - see this project's README.
  expect(request?.retrievalResult).toBeNull();
});
