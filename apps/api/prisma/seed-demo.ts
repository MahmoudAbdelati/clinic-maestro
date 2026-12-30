import type { FixedRoleName } from "@clinic/shared";
import { hashPassword } from "../src/auth/password-hashing.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";
import { syncFixedRoles } from "../src/roles/sync-fixed-roles.js";

const MIN_PASSWORD_LENGTH = 12;

// Clinic names aren't unique in the database, so fixed ids are how a second run finds
// the same clinics again. .test emails can never belong to a real person.
export const DEMO_CLINICS = [
  { id: "019b6000-0000-7000-8000-000000000001", name: "Nile Clinic (demo)" },
  { id: "019b6000-0000-7000-8000-000000000002", name: "Delta Clinic (demo)" },
] as const;

const [NILE, DELTA] = DEMO_CLINICS;

type DemoStaff = { email: string; name: string; jobs: [clinicId: string, role: FixedRoleName][] };

export const DEMO_STAFF: readonly DemoStaff[] = [
  { email: "owner@example.test", name: "Omar (demo)", jobs: [[NILE.id, "Owner"]] },
  { email: "nurse@example.test", name: "Nada (demo)", jobs: [[NILE.id, "Nurse"]] },
  { email: "reception@example.test", name: "Rana (demo)", jobs: [[NILE.id, "Receptionist"]] },
  // One login, two clinics, a different role in each: shows that access follows the clinic.
  {
    email: "doctor@example.test",
    name: "Dr. Dina (demo)",
    jobs: [
      [NILE.id, "Doctor"],
      [DELTA.id, "Owner-doctor"],
    ],
  },
  {
    email: "nurse-reception@example.test",
    name: "Samir (demo)",
    jobs: [[DELTA.id, "Nurse-receptionist"]],
  },
];

/**
 * Fills the database with fake clinics and staff. Safe to run again: it creates no
 * duplicates and puts the demo roles back. A password that is already set stays as it is.
 */
export async function seedDemo(prisma: PrismaClient, password: string | undefined): Promise<void> {
  // Checked before any write. The value itself never goes into the message.
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `SEED_PASSWORD must be set, with at least ${MIN_PASSWORD_LENGTH} characters. ` +
        "If it contains #, put it in double quotes in .env: everything after an unquoted # is ignored.",
    );
  }
  // One hash per person: each gets its own salt, so the table doesn't show who shares a
  // password. Done before the transaction, because hashing is slow on purpose.
  const staff = await Promise.all(
    DEMO_STAFF.map(async (person) => ({ ...person, passwordHash: await hashPassword(password) })),
  );

  // All or nothing: a crash halfway leaves the database as it was.
  await prisma.$transaction(
    async (tx) => {
      for (const clinic of DEMO_CLINICS) {
        await tx.organization.upsert({ where: { id: clinic.id }, create: clinic, update: {} });
        await syncFixedRoles(tx, clinic.id);
      }

      for (const { email, name, jobs, passwordHash } of staff) {
        const user = await tx.user.upsert({
          where: { email },
          create: { email, name, passwordHash },
          update: {},
        });
        for (const [organizationId, roleName] of jobs) {
          const role = await tx.role.findUniqueOrThrow({
            where: { organizationId_name: { organizationId, name: roleName } },
          });
          await tx.membership.upsert({
            where: { userId_organizationId: { userId: user.id, organizationId } },
            create: { organizationId, userId: user.id, roleId: role.id },
            update: { roleId: role.id, status: "ACTIVE" },
          });
        }
      }
    },
    // Many small queries. Prisma's default limit of 5 s may be short for a remote database.
    { timeout: 30_000 },
  );
}
