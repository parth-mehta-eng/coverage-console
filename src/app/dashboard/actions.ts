"use server";

import { redirect } from "next/navigation";

import { getCurrentMembership } from "@/lib/current-membership";
import { createCoverageRequest } from "@/lib/coverage-requests";
import { requireAdmin } from "@/lib/rbac";

/**
 * Submission is admin-only (ADR 0002: "who can submit a coverage request versus who can only
 * view the tenant's history"). Enforced here, server-side, on every call - not just by hiding the
 * form from members in the UI, which a direct POST would bypass entirely.
 */
export async function submitCoverageRequestAction(
  formData: FormData,
): Promise<void> {
  const membership = await getCurrentMembership();
  if (!membership) {
    redirect("/api/auth/signin");
  }
  requireAdmin(membership.role);

  const procedureDescription = formData.get("procedureDescription");
  const clinicalScenario = formData.get("clinicalScenario");
  if (
    typeof procedureDescription !== "string" ||
    !procedureDescription.trim()
  ) {
    throw new Error("Procedure description is required.");
  }
  if (typeof clinicalScenario !== "string" || !clinicalScenario.trim()) {
    throw new Error("Clinical scenario is required.");
  }

  await createCoverageRequest({
    tenantId: membership.tenantId,
    createdByUserId: membership.userId,
    procedureDescription: procedureDescription.trim(),
    clinicalScenario: clinicalScenario.trim(),
  });

  redirect("/dashboard");
}
