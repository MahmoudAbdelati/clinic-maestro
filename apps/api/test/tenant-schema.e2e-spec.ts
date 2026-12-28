import { randomUUID } from "node:crypto";
import { PrismaService } from "./../src/prisma/prisma.service.js";

// Runs a write that must fail and returns the full error text, which names the database
// rule (constraint) that refused it. Checking the name matters: otherwise a test could
// pass because of a different mistake, such as a missing field.
async function refusal(write: Promise<unknown>): Promise<string> {
  try {
    await write;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const meta = "meta" in error ? JSON.stringify(error.meta) : "";
    return `${error.message} ${meta}`;
  }
  return "NOT REFUSED: the database accepted this write";
}

// Issue #10: the database itself must refuse rows that mix two clinics.
// Real database: the test DB. A fake Prisma would accept anything and prove nothing.
describe("multi-tenant schema (e2e)", () => {
  let prisma: PrismaService;
  const organizationIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(() => {
    prisma = new PrismaService();
  });

  // Deletes only the rows this file created, children first (deletes are restricted).
  afterAll(async () => {
    const ours = { organizationId: { in: organizationIds } };
    await prisma.membership.deleteMany({ where: ours });
    await prisma.role.deleteMany({ where: ours });
    await prisma.organization.deleteMany({ where: { id: { in: organizationIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  // Creates a fake clinic with one role.
  async function createClinic(roleName = "Doctor") {
    const organization = await prisma.organization.create({ data: { name: "Fake clinic" } });
    organizationIds.push(organization.id);
    const role = await prisma.role.create({
      data: { organizationId: organization.id, name: roleName },
    });
    return { organizationId: organization.id, roleId: role.id };
  }

  // Creates a fake user with an email nobody else has.
  async function createUser() {
    const user = await prisma.user.create({
      data: { email: `${randomUUID()}@example.test`, name: "Fake user" },
    });
    userIds.push(user.id);
    return user;
  }

  // Creates a clinic with one member.
  async function createMember() {
    const nile = await createClinic();
    const user = await createUser();
    await prisma.membership.create({ data: { ...nile, userId: user.id } });
    return { ...nile, userId: user.id };
  }

  describe("accepted", () => {
    // One login, two clinics, a different role in each.
    it("T1: a user can join two clinics with a different role in each", async () => {
      const nile = await createClinic("Doctor");
      const delta = await createClinic("Owner");
      const user = await createUser();
      await prisma.membership.create({ data: { ...nile, userId: user.id } });
      await prisma.membership.create({ data: { ...delta, userId: user.id } });

      const memberships = await prisma.membership.findMany({
        where: { userId: user.id },
        select: { organizationId: true, role: { select: { name: true } } },
      });
      expect(memberships).toHaveLength(2);
      expect(memberships).toEqual(
        expect.arrayContaining([
          { organizationId: nile.organizationId, role: { name: "Doctor" } },
          { organizationId: delta.organizationId, role: { name: "Owner" } },
        ]),
      );
    });

    // Role names are unique inside one clinic, not across all clinics.
    it("T2: two clinics can both have a role with the same name", async () => {
      const nile = await createClinic("Doctor");
      const delta = await createClinic("Doctor");
      expect(nile.roleId).not.toBe(delta.roleId);
    });
  });

  describe("refused: mixing two clinics (security)", () => {
    // The main rule of this schema: the role must belong to the same clinic.
    it("T3: a membership can't use a role from another clinic", async () => {
      const nile = await createClinic();
      const delta = await createClinic();
      const user = await createUser();
      const error = await refusal(
        prisma.membership.create({
          data: { organizationId: nile.organizationId, roleId: delta.roleId, userId: user.id },
        }),
      );
      expect(error).toMatch(/\bmemberships_organization_id_role_id_fkey\b/);
    });

    // Same rule, but through an edit of a correct row.
    it("T4: an existing membership can't be moved to a role from another clinic", async () => {
      const nile = await createClinic();
      const delta = await createClinic();
      const user = await createUser();
      const membership = await prisma.membership.create({ data: { ...nile, userId: user.id } });
      const error = await refusal(
        prisma.membership.update({
          where: { id: membership.id },
          data: { roleId: delta.roleId },
        }),
      );
      expect(error).toMatch(/\bmemberships_organization_id_role_id_fkey\b/);
    });

    // Same rule for permissions.
    it("T5: a permission can't be put on a role from another clinic", async () => {
      const nile = await createClinic();
      const delta = await createClinic();
      const error = await refusal(
        prisma.rolePermission.create({
          data: {
            organizationId: nile.organizationId,
            roleId: delta.roleId,
            permission: "patients.view",
          },
        }),
      );
      expect(error).toMatch(/\brole_permissions_organization_id_role_id_fkey\b/);
    });

    // Without "onUpdate: Restrict", this one update would also move the role's members.
    it("T14: a role in use can't be moved to another clinic", async () => {
      const nile = await createClinic("Nurse");
      const delta = await createClinic("Doctor");
      const user = await createUser();
      await prisma.membership.create({ data: { ...nile, userId: user.id } });
      const error = await refusal(
        prisma.role.update({
          where: { id: nile.roleId },
          data: { organizationId: delta.organizationId },
        }),
      );
      expect(error).toMatch(/\bmemberships_organization_id_role_id_fkey\b/);
    });
  });

  describe("refused: duplicates", () => {
    // One membership per person per clinic, even with another role.
    it("T6: a user can't join the same clinic twice", async () => {
      const nile = await createClinic("Doctor");
      const owner = await prisma.role.create({
        data: { organizationId: nile.organizationId, name: "Owner" },
      });
      const user = await createUser();
      await prisma.membership.create({ data: { ...nile, userId: user.id } });
      const error = await refusal(
        prisma.membership.create({ data: { ...nile, roleId: owner.id, userId: user.id } }),
      );
      expect(error).toMatch(/\bmemberships_user_id_organization_id_key\b/);
    });

    // The app must reactivate the old membership of staff who come back (not built yet).
    it("T16: a disabled member can't be added to the same clinic again", async () => {
      const nile = await createClinic("Doctor");
      const owner = await prisma.role.create({
        data: { organizationId: nile.organizationId, name: "Owner" },
      });
      const user = await createUser();
      await prisma.membership.create({
        data: { ...nile, userId: user.id, status: "DISABLED" },
      });
      const error = await refusal(
        prisma.membership.create({
          data: { ...nile, roleId: owner.id, userId: user.id },
        }),
      );
      expect(error).toMatch(/\bmemberships_user_id_organization_id_key\b/);
    });

    // Two "Doctor" roles in one clinic would confuse the owner.
    it("T7: a clinic can't have two roles with the same name", async () => {
      const nile = await createClinic("Doctor");
      const error = await refusal(
        prisma.role.create({ data: { organizationId: nile.organizationId, name: "Doctor" } }),
      );
      expect(error).toMatch(/\broles_organization_id_name_key\b/);
    });

    // One email = one account.
    it("T8a: the same email can't be used twice", async () => {
      const user = await createUser();
      const error = await refusal(
        prisma.user.create({ data: { email: user.email, name: "Fake copy" } }),
      );
      expect(error).toMatch(/\busers_email_key\b/);
    });

    // Closes the way around T8a: the same email written with capital letters.
    it("T8b: an email with capital letters is refused", async () => {
      const error = await refusal(
        prisma.user.create({ data: { email: `Sara-${randomUUID()}@example.test`, name: "Sara" } }),
      );
      expect(error).toMatch(/\busers_email_lowercase\b/);
    });

    // A role either has a permission or not; twice means nothing.
    it("T9: a role can't have the same permission twice", async () => {
      const nile = await createClinic();
      const data = { ...nile, permission: "patients.view" };
      await prisma.rolePermission.create({ data });
      const error = await refusal(prisma.rolePermission.create({ data }));
      expect(error).toMatch(/\brole_permissions_pkey\b/);
    });
  });

  // Deleting something that is still in use must never take other rows with it.
  describe("refused: deleting what a membership still uses (T10)", () => {
    // The clinic is used by its roles and its memberships; Postgres reports either one.
    it("T10a: the clinic", async () => {
      const { organizationId } = await createMember();
      const error = await refusal(prisma.organization.delete({ where: { id: organizationId } }));
      expect(error).toMatch(/\b(roles|memberships)_organization_id_fkey\b/);
    });

    // Staff who leave are disabled instead (MembershipStatus.DISABLED).
    it("T10b: the user", async () => {
      const { userId } = await createMember();
      const error = await refusal(prisma.user.delete({ where: { id: userId } }));
      expect(error).toMatch(/\bmemberships_user_id_fkey\b/);
    });

    // A member must never be left without a role.
    it("T10c: the role", async () => {
      const { roleId } = await createMember();
      const error = await refusal(prisma.role.delete({ where: { id: roleId } }));
      expect(error).toMatch(/\bmemberships_organization_id_role_id_fkey\b/);
    });
  });

  describe("structure", () => {
    // Permission rows are a part of the role, so they go with it.
    it("T11: deleting an unused role also deletes its permissions", async () => {
      const nile = await createClinic();
      await prisma.rolePermission.create({ data: { ...nile, permission: "patients.view" } });
      await prisma.role.delete({ where: { id: nile.roleId } });
      expect(await prisma.rolePermission.count({ where: { roleId: nile.roleId } })).toBe(0);
    });

    // Reads Postgres's own list of links and indexes, so it also covers future tables.
    // "Covered" = the link's columns are the first columns of some full index.
    it("T12: every foreign key is covered by an index", async () => {
      const links = await prisma.$queryRaw<{ name: string; covered: boolean }[]>`
        SELECT c.conname AS name, EXISTS (
          SELECT 1 FROM pg_index i
          WHERE i.indrelid = c.conrelid AND i.indisvalid AND i.indpred IS NULL
            AND i.indnkeyatts >= cardinality(c.conkey)
            AND (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
        ) AS covered
        FROM pg_constraint c
        WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace`;
      // Guards against a query that finds nothing and passes for the wrong reason.
      expect(links.length).toBeGreaterThanOrEqual(5);
      expect(links.filter((link) => !link.covered)).toEqual([]);
    });

    // Postgres skips a foreign key check when one of its columns is empty, so an optional
    // column would switch off the clinic rule. A later link that is optional on purpose
    // needs its own exception here, with the reason.
    it("T15 (security): no foreign key column can be empty", async () => {
      const columns = await prisma.$queryRaw<{ name: string; required: boolean }[]>`
        SELECT c.conname || '.' || a.attname AS name, a.attnotnull AS required
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
        WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace`;
      expect(columns.length).toBeGreaterThanOrEqual(7);
      expect(columns.filter((column) => !column.required)).toEqual([]);
    });

    // Nobody has to remember to set the status of a new member.
    it("T13: a new membership is ACTIVE by default", async () => {
      const nile = await createClinic();
      const user = await createUser();
      const membership = await prisma.membership.create({ data: { ...nile, userId: user.id } });
      expect(membership.status).toBe("ACTIVE");
    });
  });
});
