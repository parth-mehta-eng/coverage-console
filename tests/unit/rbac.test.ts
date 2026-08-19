import { describe, expect, it } from "vitest";

import { ForbiddenError } from "../../src/lib/errors";
import { requireAdmin } from "../../src/lib/rbac";

describe("requireAdmin", () => {
  it("allows an admin through without throwing", () => {
    expect(() => requireAdmin("admin")).not.toThrow();
  });

  it("rejects a member with ForbiddenError", () => {
    expect(() => requireAdmin("member")).toThrow(ForbiddenError);
  });
});
