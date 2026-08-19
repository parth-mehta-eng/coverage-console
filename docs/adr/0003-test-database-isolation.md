# ADR 0003 — Tests get their own database, never the dev database

Status: accepted
Date: 2026-08-19

## Context

`tests/setup.ts` loaded `.env.local` and left `DATABASE_URL`/`APP_DATABASE_URL` pointing at the
same local Postgres database `npm run dev` and `npm run db:seed` use. The integration tests'
`afterEach` hooks run `TRUNCATE coverage_requests, memberships, audit_log, tenants, users CASCADE`
against whatever database those variables point to.

This was live, not theoretical: the demo tenant was seeded, a login was verified working against
a real running dev server in a browser, the test suite was run afterward for an unrelated
verification pass, and the next login attempt failed - `TRUNCATE ... CASCADE` had deleted the
seeded user along with everything else. The exact same class of bug is already documented and
fixed in `coverage-copilot`'s ADR 0003 (a Python project, same underlying mistake: a test
teardown with no boundary against the database a developer is actively using). That fix wasn't
carried over when this project's test suite was first written.

## Decision

`tests/setup.ts` derives `{database}_test` from both `DATABASE_URL` and `APP_DATABASE_URL`,
creates that database if it doesn't exist, grants `app_user` the same per-database access
`db-init/01-app-role.sql` grants on the real one, runs migrations against it via Drizzle's
programmatic migrator, and overwrites `process.env.DATABASE_URL`/`APP_DATABASE_URL` for the rest
of that test file's process. Every test file, and everything it imports (`src/db/client.ts`
included), reads those variables fresh - overriding them before any test code runs is what
actually redirects the suite away from dev data, not a comment asking future code to remember to.

This runs once per test file rather than once for the whole suite (a `vitest.config.mts`
`setupFiles` limitation - `globalSetup` would run once, but doesn't reliably propagate
`process.env` mutations to worker processes the way per-file setup does). Idempotent
create-if-missing keeps the repeated work cheap after the first file.

## Consequences

Verified by running the full suite twice against a Postgres instance with the demo tenant already
seeded, and checking the dev database's `users` table survived both runs. It did - `console_test`
now exists as a genuinely separate database that the CREATE DATABASE / GRANT / migrate sequence
provisions on demand, and `console` is never touched by a test file again.

Local dev now needs one thing CI's ephemeral service container doesn't: a Postgres instance that
persists between test runs and manual use, so the isolation has to hold by construction, not by
whichever database happens to be empty that day.
