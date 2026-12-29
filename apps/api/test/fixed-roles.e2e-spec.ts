import { randomUUID } from "node:crypto";
import { FIXED_ROLES, PERMISSIONS } from "@clinic/shared";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { syncFixedRoles } from "../src/roles/sync-fixed-roles.js";

// Issue #12, on the real test database: a fake one would accept any permission name.
describe("fixed roles and permissions (e2e)", () => {
  let prisma: PrismaService;
  const organizationIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(() => {
    prisma = new PrismaService();
  });

  // Deletes only the rows this file created, children first (deletes are restricted).
  afterAll(async () => {
    await prisma.role.deleteMany({ where: { organizationId: { in: organizationIds } } });
    await prisma.organization.deleteMany({ where: { id: { in: organizationIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  // Creates a fake clinic that already has the fixed roles.
  async function createClinic(): Promise<string> {
    const { id } = await prisma.organization.create({ data: { name: "Fake clinic" } });
    organizationIds.push(id);
    await prisma.$transaction((tx) => syncFixedRoles(tx, id));
    return id;
  }

  // Reads a clinic's roles from the database as { role name: sorted permissions }.
  async function readRoles(organizationId: string): Promise<Record<string, string[]>> {
    const roles = await prisma.role.findMany({
      where: { organizationId },
      select: { name: true, permissions: { select: { permission: true } } },
    });
    return Object.fromEntries(
      roles.map((role) => [role.name, role.permissions.map((p) => p.permission).toSorted()]),
    );
  }

  // What every clinic should have, in the same shape as readRoles().
  const expectedRoles = Object.fromEntries(
    Object.entries(FIXED_ROLES).map(([name, permissions]) => [name, permissions.toSorted()]),
  );

  // Checks the name of the rule, so the test can't pass because of a different mistake.
  it("T4 (security): the database refuses a misspelled permission", async () => {
    const organizationId = await createClinic();
    const role = await prisma.role.findFirstOrThrow({ where: { organizationId } });
    await expect(
      prisma.rolePermission.create({
        data: { organizationId, roleId: role.id, permission: "patients.veiw" },
      }),
    ).rejects.toThrow(/\brole_permissions_permission_known\b/);
  });

  // Reads the rule back from Postgres. A name added in only one of the two places fails here.
  it("T5: the database and @clinic/shared have the same permission list", async () => {
    const [rule] = await prisma.$queryRaw<{ definition: string }[]>`
      SELECT pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE conname = 'role_permissions_permission_known'`;
    const names = Array.from(rule.definition.matchAll(/'([^']+)'/g), (match) => match[1]);
    expect(names.toSorted()).toEqual(PERMISSIONS.toSorted());
  });

  // The normal case for a new clinic.
  it("T6a: a clinic gets all 6 roles with their permissions", async () => {
    expect(await readRoles(await createClinic())).toEqual(expectedRoles);
  });

  // Breaks one role in both directions, then checks that the repair keeps the same row.
  it("T6b (security): running again repairs a changed role and keeps its id", async () => {
    const organizationId = await createClinic();
    const where = { organizationId_name: { organizationId, name: "Receptionist" } };
    const before = await prisma.role.findUniqueOrThrow({ where });
    const roleId = before.id;
    await prisma.rolePermission.create({
      data: { organizationId, roleId, permission: "visits.view" },
    });
    await prisma.rolePermission.deleteMany({
      where: { organizationId, roleId, permission: "payments.take" },
    });

    await prisma.$transaction((tx) => syncFixedRoles(tx, organizationId));

    expect(await readRoles(organizationId)).toEqual(expectedRoles);
    expect((await prisma.role.findUniqueOrThrow({ where })).id).toBe(roleId);
  });

  // Repairing clinic A must never touch clinic B, even if B's roles look wrong.
  it("T6c (security): running for one clinic leaves the others alone", async () => {
    const nile = await createClinic();
    const delta = await createClinic();
    await prisma.rolePermission.deleteMany({
      where: { organizationId: delta, permission: "payments.take" },
    });
    const deltaBefore = await readRoles(delta);

    await prisma.$transaction((tx) => syncFixedRoles(tx, nile));

    expect(await readRoles(delta)).toEqual(deltaBefore);
  });

  // An owner can add staff before they choose a password.
  it("T10: a user can be saved without a password", async () => {
    const user = await prisma.user.create({
      data: { email: `${randomUUID()}@example.test`, name: "Fake user" },
    });
    userIds.push(user.id);
    expect(user.passwordHash).toBeNull();
  });
});
