/**
 * Row-level security note (ADR 0001): every tenant-scoped table calls .enableRLS() and defines a
 * pgPolicy filtering on current_setting('app.tenant_id'). tenants/users/memberships are not
 * tenant-scoped themselves - a user's tenant membership is what RLS on the *other* tables keys
 * off of, so those three stay globally readable by the app's own queries (never exposed directly
 * to client-supplied filters) rather than RLS-protected in a way that would be circular.
 *
 * Policies compare tenant_id::text to current_setting(...) rather than casting the setting to
 * ::uuid. Confirmed against a real pooled connection: current_setting('app.tenant_id', true)
 * returns NULL only on a session that has never touched that GUC name at all. Once any query on
 * a pooled connection has set it (even inside a transaction that already committed), Postgres's
 * placeholder for that custom variable class reverts to an empty string, not NULL, on later
 * transactions that don't set it. tenant_id = ''::uuid throws (invalid uuid syntax) instead of
 * cleanly returning zero rows - still fail-closed, but as a crash rather than an empty result,
 * which the isolation test suite (tests/integration/rls-isolation.test.ts) caught on a second
 * test in the same file reusing a pool connection from the first. Text comparison makes the
 * "no tenant context" case a deterministic false, not a database error, in every case.
 */
import { sql } from "drizzle-orm";
import {
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const membershipRole = pgEnum("membership_role", ["admin", "member"]);

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name"),
  email: text("email").notNull().unique(),
  // Nullable: a future OAuth-only user has no password to hash. Never selected into a session
  // or API response - see src/lib/auth.ts.
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    role: membershipRole("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("memberships_user_tenant_unique").on(t.userId, t.tenantId)],
);

// Tenant-scoped: RLS-protected per ADR 0001. Mirrors the shape of a scenario evaluated against
// coverage-copilot's retrieval API - this app is the console around that flagship, not a
// reimplementation of it.
export const coverageRequests = pgTable(
  "coverage_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    procedureDescription: text("procedure_description").notNull(),
    clinicalScenario: text("clinical_scenario").notNull(),
    // Raw retrieval results from coverage-copilot, kept verbatim for audit/replay rather than
    // re-derived - a citation shown to a user has to match what was actually retrieved that day.
    retrievalResult: jsonb("retrieval_result"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    pgPolicy("tenant_isolation", {
      for: "all",
      using: sql`${t.tenantId}::text = current_setting('app.tenant_id', true)`,
    }),
  ],
).enableRLS();

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    // Append-only: no update/delete policy is defined below, only insert + select. There is
    // deliberately no code path in this app that updates or deletes an audit_log row.
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    pgPolicy("tenant_isolation_select", {
      for: "select",
      using: sql`${t.tenantId}::text = current_setting('app.tenant_id', true)`,
    }),
    pgPolicy("tenant_isolation_insert", {
      for: "insert",
      withCheck: sql`${t.tenantId}::text = current_setting('app.tenant_id', true)`,
    }),
  ],
).enableRLS();

export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type CoverageRequest = typeof coverageRequests.$inferSelect;
export type NewCoverageRequest = typeof coverageRequests.$inferInsert;
export type AuditLogEntry = typeof auditLog.$inferSelect;
