import { FIXED_ROLES } from "@clinic/shared";
import { DEMO_CLINICS, DEMO_STAFF, seedDemo } from "../prisma/seed-demo.js";
import { verifyPassword } from "../src/auth/password-hashing.js";
import { PrismaService } from "../src/prisma/prisma.service.js";

// Made up for this test only.
const PASSWORD = "fake-seed-password";

describe("demo seed (e2e)", () => {
  let prisma: PrismaService;
  const clinicIds = DEMO_CLINICS.map((clinic) => clinic.id);
  const emails = DEMO_STAFF.map((person) => person.email);

  // Removes only the demo rows, children first.
  async function removeDemo(): Promise<void> {
    await prisma.membership.deleteMany({ where: { organizationId: { in: clinicIds } } });
    await prisma.role.deleteMany({ where: { organizationId: { in: clinicIds } } });
    await prisma.organization.deleteMany({ where: { id: { in: clinicIds } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
  }

  // Everything the seed writes, ids and password hashes included, in a fixed order.
  async function readDemo() {
    return {
      clinics: await prisma.organization.findMany({
        where: { id: { in: clinicIds } },
        orderBy: { id: "asc" },
      }),
      users: await prisma.user.findMany({
        where: { email: { in: emails } },
        orderBy: { id: "asc" },
      }),
      permissions: await prisma.rolePermission.findMany({
        where: { organizationId: { in: clinicIds } },
        orderBy: [{ roleId: "asc" }, { permission: "asc" }],
      }),
      memberships: await prisma.membership.findMany({
        where: { organizationId: { in: clinicIds } },
        select: { id: true, userId: true, organizationId: true, status: true, role: true },
        orderBy: { id: "asc" },
      }),
    };
  }

  beforeAll(() => {
    prisma = new PrismaService();
  });

  // Every test starts without demo rows, so the order of the tests doesn't matter.
  beforeEach(removeDemo);

  afterAll(async () => {
    await removeDemo();
    await prisma.$disconnect();
  });

  // Uses another password the second time: a password that is already set must not change.
  it("T11: running twice gives the same rows", async () => {
    await seedDemo(prisma, PASSWORD);
    const first = await readDemo();
    expect(first.users).toHaveLength(DEMO_STAFF.length);

    await seedDemo(prisma, "another-fake-password");

    expect(await readDemo()).toEqual(first);
  });

  // The demo must be able to show every role, and one login in two clinics.
  it("T12: all 6 roles are used, and one person works in both clinics", async () => {
    await seedDemo(prisma, PASSWORD);
    const { memberships } = await readDemo();

    const usedRoles = new Set(memberships.map((membership) => membership.role.name));
    expect([...usedRoles].toSorted()).toEqual(Object.keys(FIXED_ROLES).toSorted());

    const doctor = await prisma.user.findUniqueOrThrow({
      where: { email: "doctor@example.test" },
      include: { memberships: true },
    });
    expect(doctor.memberships.map((m) => m.organizationId).toSorted()).toEqual(
      clinicIds.toSorted(),
    );
  });

  // Login (#13) will need this: the saved hash must match the password that was given.
  it("T7 (security): demo users are saved with a hash of the seed password", async () => {
    await seedDemo(prisma, PASSWORD);
    const { users } = await readDemo();
    for (const { passwordHash } of users) {
      expect(passwordHash).not.toContain(PASSWORD);
      expect(await verifyPassword(passwordHash ?? "", PASSWORD)).toBe(true);
    }
  });

  // Equal hashes would show anyone who reads the table that these people share a password.
  it("T14 (security): demo users never share a hash, even with the same password", async () => {
    await seedDemo(prisma, PASSWORD);
    const { users } = await readDemo();
    expect(new Set(users.map((user) => user.passwordHash)).size).toBe(DEMO_STAFF.length);
  });

  // Also checks that nothing was written and that the message doesn't repeat the password.
  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["too short", "short-pass1"],
  ])("T13 (security): stops when the seed password is %s", async (_case, password) => {
    const error: unknown = await seedDemo(prisma, password).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toMatch(/SEED_PASSWORD must be set/);
    // A long password can still arrive short: .env cuts it at an unquoted #.
    expect(String(error)).toMatch(/double quotes/);
    if (password) expect(String(error)).not.toContain(password);
    expect((await readDemo()).users).toEqual([]);
  });
});
