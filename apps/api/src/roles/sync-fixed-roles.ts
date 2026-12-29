import { FIXED_ROLES } from "@clinic/shared";
import type { Prisma } from "../generated/prisma/client.js";

/**
 * Gives one clinic the fixed roles, each with exactly the permissions from @clinic/shared.
 * Safe to run again: it adds what is missing, removes what shouldn't be there, and keeps
 * the role rows, because staff memberships point at them.
 *
 * Takes a transaction, so a clinic never ends up with half of its roles.
 */
export async function syncFixedRoles(
  tx: Prisma.TransactionClient,
  organizationId: string,
): Promise<void> {
  for (const [name, permissions] of Object.entries(FIXED_ROLES)) {
    const role = await tx.role.upsert({
      where: { organizationId_name: { organizationId, name } },
      create: { organizationId, name },
      update: {},
    });
    await tx.rolePermission.deleteMany({
      where: { organizationId, roleId: role.id, permission: { notIn: [...permissions] } },
    });
    await tx.rolePermission.createMany({
      data: permissions.map((permission) => ({ organizationId, roleId: role.id, permission })),
      skipDuplicates: true,
    });
  }
}
