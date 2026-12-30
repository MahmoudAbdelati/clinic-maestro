import { argon2id, hash, verify } from "argon2";

// The minimum from the OWASP Password Storage Cheat Sheet. Written out instead of using
// the package's defaults (64 MiB, 4 threads), which are heavy for a small free server.
// argon2id is the package's default type; it is named here so a change can't go unnoticed.
const OWASP_MINIMUM = {
  type: argon2id,
  memoryCost: 19_456, // KiB = 19 MiB
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * Turns a password into a hash that can't be turned back. The result also holds the
 * settings and a random salt, so the same password gives a different hash every time.
 */
export function hashPassword(password: string): Promise<string> {
  return hash(password, OWASP_MINIMUM);
}

/** Does this password belong to this hash? The settings and salt are read from the hash. */
export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
