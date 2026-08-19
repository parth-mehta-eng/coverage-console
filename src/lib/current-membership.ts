import { eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db/client";
import { memberships, tenants } from "@/db/schema";

export interface CurrentMembership {
  userId: string;
  userEmail: string;
  tenantId: string;
  tenantName: string;
  role: "admin" | "member";
}

/**
 * Resolves the signed-in user's tenant and role. Deliberately takes the first membership row
 * (ADR 0002: a user belonging to more than one tenant, with a chooser between them, is out of
 * scope for the MVP). Queries the unscoped db client, not withTenant() - this *is* the lookup
 * that tells every RLS-protected query which tenant_id to scope to, so it can't itself depend on
 * already knowing one.
 */
export async function getCurrentMembership(): Promise<CurrentMembership | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const [row] = await db
    .select({
      tenantId: tenants.id,
      tenantName: tenants.name,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(tenants, eq(memberships.tenantId, tenants.id))
    .where(eq(memberships.userId, userId))
    .limit(1);

  if (!row) return null;

  return {
    userId,
    userEmail: session.user?.email ?? "",
    tenantId: row.tenantId,
    tenantName: row.tenantName,
    role: row.role,
  };
}
