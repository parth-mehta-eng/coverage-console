import { ForbiddenError } from "@/lib/errors";

export type Role = "admin" | "member";

/**
 * Pulled out of the server action so this is testable without a Next.js request context (auth(),
 * cookies(), redirect() all need one). ADR 0002: admins submit requests, members view only.
 */
export function requireAdmin(role: Role): void {
  if (role !== "admin") {
    throw new ForbiddenError(
      "Only tenant admins can submit coverage requests.",
    );
  }
}
