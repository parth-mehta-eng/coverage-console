import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "../../src/lib/password";

describe("password hashing", () => {
  it("round-trips: the original password verifies against its own hash", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hash, "correct horse battery staple")).toBe(
      true,
    );
  });

  it("rejects the wrong password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hash, "wrong password")).toBe(false);
  });

  it("produces an argon2id hash, not some other algorithm", async () => {
    const hash = await hashPassword("test");
    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it("salts hashes - the same password hashes differently each time", async () => {
    const a = await hashPassword("same password");
    const b = await hashPassword("same password");
    expect(a).not.toBe(b);
  });
});
