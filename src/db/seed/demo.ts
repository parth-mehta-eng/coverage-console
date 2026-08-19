/**
 * Seeds the demo tenant the README publishes a login for, so the live deployment is explorable
 * with zero signup - see ADR 0002. Idempotent: safe to re-run against an already-seeded database
 * (upserts on the natural unique keys rather than assuming an empty table).
 */
import { eq } from "drizzle-orm";

// Relative, not the "@/" alias: this script runs under tsx directly (see package.json's
// db:seed), not through Next.js's own module resolution, and tsx doesn't apply tsconfig path
// mapping without extra configuration this one-off script isn't worth carrying.
import { hashPassword } from "../../lib/password";
import { db } from "../client";
import { memberships, tenants, users } from "../schema";

const DEMO_TENANT_SLUG = "demo";
const DEMO_EMAIL = "demo@coverage-console.example";
const DEMO_PASSWORD = "CoverageConsoleDemo!25";

async function seed() {
  const [tenant] = await db
    .insert(tenants)
    .values({ name: "Demo Tenant", slug: DEMO_TENANT_SLUG })
    .onConflictDoUpdate({ target: tenants.slug, set: { name: "Demo Tenant" } })
    .returning();

  if (!tenant) {
    throw new Error("Failed to seed demo tenant");
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const [user] = await db
    .insert(users)
    .values({ name: "Demo User", email: DEMO_EMAIL, passwordHash })
    .onConflictDoUpdate({ target: users.email, set: { passwordHash } })
    .returning();

  if (!user) {
    throw new Error("Failed to seed demo user");
  }

  const [existingMembership] = await db
    .select()
    .from(memberships)
    .where(eq(memberships.userId, user.id))
    .limit(1);

  if (!existingMembership) {
    await db.insert(memberships).values({
      userId: user.id,
      tenantId: tenant.id,
      role: "admin",
    });
  }

  console.log(
    `Seeded demo tenant "${DEMO_TENANT_SLUG}" and user ${DEMO_EMAIL}`,
  );
}

seed()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
