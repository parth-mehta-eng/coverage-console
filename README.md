# coverage-console

The multi-tenant web console around [coverage-copilot](https://github.com/parth-mehta-eng/coverage-copilot):
organizations sign in, submit a coverage scenario, and see their own request history - never
another tenant's, enforced at the database layer, not just in application code.

Free to run end to end: [Vercel Hobby](https://vercel.com/docs/limits) + [Neon's free Postgres tier](https://neon.tech/pricing)
both have generous no-credit-card tiers (verified current as of 2026-08; Vercel Hobby is
non-commercial-use only, which a portfolio demo is). Local dev needs nothing but Docker.

## Why row-level security, not an app-code filter

The failure mode this project is built to survive: an engineer forgets a `WHERE tenant_id = ?`
clause, once, in one query. With RLS, that mistake returns zero rows instead of another tenant's
data - loud-wrong (a bug report) instead of silent-wrong (a data breach). See
[ADR 0001](docs/adr/0001-multi-tenant-row-level-security.md) for the design, and
[`tests/integration/rls-isolation.test.ts`](tests/integration/rls-isolation.test.ts) for the proof:
it doesn't just assert isolation holds, it disables the RLS policy mid-test and confirms the same
assertion then fails - a test that can't fail proves nothing.

## Run it

Requirements: Node 22+, Docker.

```bash
npm install
docker compose up -d          # Postgres + the non-superuser app_user role (db-init/)
cp .env.example .env.local    # already matches compose.yaml + db-init/
npm run db:migrate
npm run db:seed               # demo@coverage-console.example / CoverageConsoleDemo!25
npm run dev                   # http://localhost:3000
```

## Verify

```bash
npm run lint
npm run format:check
npm run typecheck
npm run test          # unit + integration (needs the RLS role from docker compose up)
npm run build
```

## Architecture

- **`src/db/schema.ts`** - Drizzle schema. `tenants`/`users`/`memberships` are global (a user's
  membership is what RLS on the tables below keys off of); `coverage_requests` and `audit_log` are
  tenant-scoped and RLS-protected.
- **`src/db/tenant-context.ts`** - `withTenant(tenantId, callback)` opens a transaction, sets
  `app.tenant_id` for that transaction only (`SET LOCAL`, via the parameterized `set_config(...)`
  function - never string-interpolated into `SET`, which isn't parameterizable and would be a SQL
  injection surface), and hands the callback a transaction-bound client. Every tenant-scoped query
  in the app goes through this - there is no other path to `coverage_requests` or `audit_log`.
- **`db-init/01-app-role.sql`** - creates `app_user`, the role the app actually connects as:
  `NOSUPERUSER NOBYPASSRLS`. The migration role (`console`, from `POSTGRES_USER`) is a superuser by
  default in the official Postgres image, and superusers bypass RLS unconditionally regardless of
  what any policy says - this project's local Postgres and CI's service container both run the
  init script explicitly for exactly that reason, not as a formality.
- **`src/lib/auth.ts`** - Auth.js (`next-auth` v5) with a Credentials provider, argon2id password
  hashing (`src/lib/password.ts`), JWT sessions. See [ADR 0002](docs/adr/0002-auth-strategy.md) for
  why JWT isn't a choice here - Auth.js requires it when Credentials is the only provider - and how
  revocation is still enforced promptly despite that (via the same per-request membership lookup
  RLS already requires).

Next.js 16 (App Router), TypeScript strict mode (plus `noUncheckedIndexedAccess`), Drizzle ORM,
Postgres, Auth.js v5. No paid API of any kind.

## Data model note

Every table, RLS policy, and constraint in `src/db/schema.ts` is real and migrated - this isn't a
mockup. What's not yet built: the actual coverage-request submission flow that calls
coverage-copilot's retrieval API and the RBAC-gated UI around it. The schema, the isolation
guarantee, and the auth layer are the part that had to be right first; the UI is the next
increment on top of a foundation that's already tested.

## License

MIT.
