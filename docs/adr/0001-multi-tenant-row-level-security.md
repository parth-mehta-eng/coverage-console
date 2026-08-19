# ADR 0001 — Shared schema, tenant isolation via Postgres row-level security

Status: accepted
Date: 2026-08-19

## Context

`coverage-console` is a multi-tenant front end: different organizations (billing teams, provider
practices) submit coverage scenarios and see only their own requests, their own audit trail,
never another tenant's. The application-layer failure mode this has to survive is an engineer
forgetting a `WHERE tenant_id = ?` clause in one query, one time, in one code path. That mistake
is easy to make and, if the database has no opinion about tenancy, invisible until it leaks data.

Two standard approaches exist:

**Schema-per-tenant** (a Postgres schema, or database, per tenant). Isolation is structural —
there's no shared table to forget a filter on. But it doesn't scale operationally past a modest
tenant count: migrations run once per tenant, connection pooling gets harder, and a free-tier
Postgres instance (this project runs on Neon's free tier) does not want hundreds of schemas.

**Shared schema, app-enforced tenant_id.** Simple, scales fine, and is exactly the approach whose
single point of failure is "a developer wrote the query correctly." No structural guarantee.

## Decision

Shared schema, with Postgres **row-level security** as the structural guarantee, not just app-code
discipline. Every tenant-scoped table gets a `tenant_id` column, `ENABLE ROW LEVEL SECURITY`, and a
policy that filters on `current_setting('app.tenant_id')`:

```sql
ALTER TABLE coverage_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON coverage_requests
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
```

The application sets `app.tenant_id` once per request, from the authenticated session, via
`SET LOCAL` inside the request's transaction — never from a client-supplied value. `SET LOCAL`
scopes the setting to the current transaction, so a connection returned to the pool carries no
leftover tenant context into the next, unrelated request.

The database role the application connects as does **not** have `BYPASSRLS`. A superuser
connection (migrations, seeding) does, deliberately — RLS is a data-access guarantee for the app,
not a migration-time obstacle.

## Consequences

A query that forgets to scope by tenant doesn't leak data — it returns zero rows, because RLS
filters at the database layer regardless of what the application's `WHERE` clause did or didn't
say. That failure is loud (a support ticket: "my data disappeared") rather than silent (a data
breach). Loud-wrong beats silent-wrong for this failure mode.

This has to be provable, not asserted: the integration suite includes a test that opens two tenant
sessions, seeds data as tenant A, and asserts tenant B's query returns nothing — with RLS
temporarily disabled in a second run of the same test to confirm the test would actually fail
without the policy in place. A test that can't fail proves nothing.

Cost: every tenant-scoped query needs the `SET LOCAL` to run first, which means transaction-scoped
connection handling throughout the app - no query can be issued outside a transaction that sets
tenant context, which constrains the data-access layer's shape from the start.
