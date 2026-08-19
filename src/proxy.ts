import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";

/**
 * Named proxy.ts, not middleware.ts - Next.js 16 renamed the convention and, more importantly,
 * fixed the runtime to Node.js (middleware.ts defaults to the Edge runtime, which cannot load
 * @node-rs/argon2's native bindings; auth.ts's Credentials provider pulls that in transitively).
 * Confirmed against the version-matched docs shipped in node_modules/next/dist/docs/ rather than
 * assumed - Edge-vs-Node is exactly the kind of thing training data goes stale on.
 *
 * Coverage note (from the same docs): a Server Action's route can silently fall outside this
 * file's matcher after a refactor, so submitCoverageRequestAction() re-checks auth/role itself
 * rather than relying on this file as the only gate - see src/app/dashboard/actions.ts.
 */
export default auth((req) => {
  if (!req.auth) {
    const signInUrl = new URL("/api/auth/signin", req.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }
});

export const config = {
  matcher: ["/dashboard/:path*"],
};
