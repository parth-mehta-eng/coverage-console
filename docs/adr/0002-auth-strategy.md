# ADR 0002 — Credentials auth with argon2id, RBAC via membership rows

Status: accepted
Date: 2026-08-19

## Context

The live demo (Vercel Hobby + Neon free tier - see the project README for why this stack is free
to run) has to work for a visitor with zero setup: no signup flow, no email delivery, no OAuth app
registration on their end. That rules out magic-link auth as the primary path - it needs a
transactional email provider, which is either a recurring cost or a free-tier account this repo
would depend on existing and staying configured. It also argues against OAuth as the _only_ path,
since a reviewer clicking a "Sign in with GitHub" button on someone else's demo is a real trust
ask that most people reasonably decline.

The system also needs role-based access: within a tenant, who can submit a coverage request versus
who can only view the tenant's history.

## Decision

**Credentials provider** (Auth.js / `next-auth@beta`, v5) as the primary path: email + password,
hashed with **argon2id**, not bcrypt - bcrypt truncates input at 72 bytes silently and has no
memory-hardness parameter, both of which argon2id fixes. A seeded demo tenant ships with a
published login (`demo@coverage-console.example` / a password stated in the README) so the live
URL is explorable with no signup.

**Roles live on the membership row, not the user row.** A `memberships` table joins `users` to
`tenants` with a `role` column (`admin` | `member`), because a person's role is a property of
their relationship to one tenant, not a property of them globally - the schema should not have to
change the day this product supports a user belonging to two organizations with different
permissions in each, even though that's out of scope for the MVP.

**Sessions are JWT, not database-backed - this is a constraint, not a preference.** Auth.js's core
package throws `UnsupportedStrategy` at startup ("Signing in with credentials only supported if JWT
strategy is enabled") whenever every configured provider is `credentials` and the session strategy
isn't `jwt` - confirmed by reading `@auth/core`'s runtime source
(`node_modules/@auth/core/lib/utils/assert.js`), not assumed from the docs. Database sessions are
only reachable by also configuring a non-Credentials provider, which would reintroduce the
per-deployment OAuth setup this ADR just argued against for the zero-setup demo. First draft of
this ADR claimed database sessions before that check was actually run against the installed
package - corrected here rather than discovered after `src/lib/auth.ts` was written against the
wrong premise.

**Revocation still isn't JWT-expiry-only**, despite the session being JWT: every tenant-scoped
request already has to look up the caller's `memberships` row to know which `tenant_id` to
`SET LOCAL` for RLS (ADR 0001). That lookup is a live database read on every request regardless of
session strategy, and it's the natural place to also reject a revoked or role-changed membership -
so revocation enforcement rides on RLS's existing per-request DB hit rather than needing database
sessions at all.

**No `@auth/drizzle-adapter`.** An adapter exists to let Auth.js manage `users`/`accounts`/
`sessions` rows for you - useful for OAuth account linking and database sessions, neither of which
this ADR uses. With JWT + Credentials-only, `authorize()` does its own Drizzle query against a
`users` table this app defines and owns, and Auth.js encodes the result into the JWT directly; an
adapter here would be an unused dependency, not a convenience. (Installed early while database
sessions still looked viable - removed once that assumption was corrected above, rather than left
in `package.json` unused.)

## Consequences

`next-auth` v5 is still published under the `beta` dist-tag as of this writing, which is worth
being upfront about rather than glossing over: it has been the actively developed line for a long
time and is what "Auth.js" (the current name for the project) refers to. Pinned to a specific
`5.0.0-beta.x` version rather than a floating `beta` tag, so a new prerelease can't change behavior
under CI without a deliberate `npm update`.

Argon2id in a serverless environment (Vercel functions) has a real cost: it's deliberately slow,
and cold-start functions pay that cost on every login rather than amortizing it across a
long-lived process. Tuned to OWASP's minimum recommended parameters for interactive login (not the
higher parameters appropriate for a long-lived server process) - documented in
`src/lib/auth.ts` next to the hashing call, not left as an unexplained magic number.

OAuth (GitHub, most likely) is a reasonable follow-up provider - Auth.js supports multiple
providers on the same account without restructuring - but isn't in the MVP because it adds a
per-deployment setup dependency (a registered OAuth app with correct callback URLs) that the
zero-setup demo goal argues against.
