import { desc, eq } from "drizzle-orm";

import { auditLog, coverageRequests } from "@/db/schema";
import { withTenant } from "@/db/tenant-context";

export async function listCoverageRequests(tenantId: string) {
  return withTenant(tenantId, (tx) =>
    tx
      .select()
      .from(coverageRequests)
      .where(eq(coverageRequests.tenantId, tenantId))
      .orderBy(desc(coverageRequests.createdAt)),
  );
}

export async function listAuditLog(tenantId: string) {
  return withTenant(tenantId, (tx) =>
    tx
      .select()
      .from(auditLog)
      .where(eq(auditLog.tenantId, tenantId))
      .orderBy(desc(auditLog.createdAt)),
  );
}

export interface NewCoverageRequestInput {
  tenantId: string;
  createdByUserId: string;
  procedureDescription: string;
  clinicalScenario: string;
}

/**
 * Inserts the request and its audit_log entry in the same withTenant() transaction - either both
 * land or neither does. A coverage request with no audit trail entry would be exactly the kind of
 * gap an append-only log exists to prevent.
 */
export async function createCoverageRequest(input: NewCoverageRequestInput) {
  return withTenant(input.tenantId, async (tx) => {
    const [request] = await tx
      .insert(coverageRequests)
      .values({
        tenantId: input.tenantId,
        createdByUserId: input.createdByUserId,
        procedureDescription: input.procedureDescription,
        clinicalScenario: input.clinicalScenario,
        // coverage-copilot doesn't yet expose an HTTP endpoint for this (see its README) - the
        // request is recorded and audited now, retrieval wiring is the next increment.
        retrievalResult: null,
      })
      .returning();

    await tx.insert(auditLog).values({
      tenantId: input.tenantId,
      actorUserId: input.createdByUserId,
      action: "coverage_request.created",
      metadata: { coverageRequestId: request?.id },
    });

    return request;
  });
}
