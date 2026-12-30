import { hashPassword, verifyPassword } from "./password-hashing.js";

// Made up for this test only.
const PASSWORD = "Fake-Passw0rd-for-tests";

describe("password hashing", () => {
  // Reads the settings that are written inside the hash itself.
  it("T7 (security): stores argon2id with the OWASP settings, not the password", async () => {
    const stored = await hashPassword(PASSWORD);
    expect(stored).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(stored).not.toContain(PASSWORD);
  });

  // The normal login case.
  it("T8: accepts the right password", async () => {
    expect(await verifyPassword(await hashPassword(PASSWORD), PASSWORD)).toBe(true);
  });

  // Each of these must be refused, not only an obviously wrong password.
  it.each([
    ["a wrong password", "another-password"],
    ["an empty password", ""],
    ["different capital letters", PASSWORD.toLowerCase()],
    ["an extra space", `${PASSWORD} `],
  ])("T8 (security): refuses %s", async (_case, attempt) => {
    expect(await verifyPassword(await hashPassword(PASSWORD), attempt)).toBe(false);
  });

  // Without a random salt, two people with the same password would have the same hash.
  it("T9 (security): the same password gives a different hash each time", async () => {
    expect(await hashPassword(PASSWORD)).not.toBe(await hashPassword(PASSWORD));
  });
});
