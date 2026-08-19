import { hash, verify } from "@node-rs/argon2";

/**
 * OWASP's minimum recommended parameters for Argon2id used interactively (login), not the
 * higher parameters appropriate for a long-lived server process - see ADR 0002. Written out
 * explicitly even though they match this library's own defaults, so the choice is visible in
 * code rather than an implicit default someone has to go check the library's source to find.
 */
const HASH_OPTIONS = {
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return hash(password, HASH_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return verify(passwordHash, password, HASH_OPTIONS);
}
