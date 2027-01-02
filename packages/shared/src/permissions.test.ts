import { describe, expect, it } from "vitest";
import {
  FIXED_ROLES,
  PERMISSIONS,
  permissionSchema,
  type FixedRoleName,
  type Permission,
} from "./permissions.js";

// The table approved in issue #12, written out by hand on purpose. If the test built it
// from the same blocks as the code, a mistake in a block would pass.
const O = "Owner";
const OD = "Owner-doctor";
const D = "Doctor";
const N = "Nurse";
const NR = "Nurse-receptionist";
const R = "Receptionist";

const APPROVED: Record<Permission, FixedRoleName[]> = {
  "staff.manage": [O, OD],
  "settings.manage": [O, OD],
  "revenue.view": [O, OD],
  "cashReport.view": [O, OD, NR, R],
  "payments.take": [NR, R],
  "patients.edit": [NR, R],
  "appointments.manage": [NR, R],
  "patients.view": [OD, D, N, NR, R],
  "queue.view": [OD, D, N, NR, R],
  "practicalAlerts.view": [OD, D, N, NR, R],
  "queue.markUrgent": [OD, D, N, NR],
  "medicalSummary.view": [OD, D, N, NR],
  "medicalSummary.edit": [OD, D, N, NR],
  "vitals.view": [OD, D, N, NR],
  "vitals.record": [OD, D, N, NR],
  "visits.view": [OD, D],
  "visits.write": [OD, D],
};

// Which roles have this permission, according to the code.
function rolesWith(permission: Permission): string[] {
  return Object.entries(FIXED_ROLES)
    .filter(([, permissions]) => permissions.includes(permission))
    .map(([role]) => role);
}

describe("fixed roles", () => {
  // Checks one row of the approved table at a time, so a failure names the permission.
  it.each(PERMISSIONS)("T1 (security): %s belongs to exactly the approved roles", (permission) => {
    expect(rolesWith(permission).toSorted()).toEqual(APPROVED[permission].toSorted());
  });

  // T1 can't see a role that has no permissions, so the role names are checked too.
  it("T1: there are exactly 6 roles, and none has a permission twice", () => {
    expect(Object.keys(FIXED_ROLES).toSorted()).toEqual([D, N, NR, O, OD, R].toSorted());
    for (const permissions of Object.values(FIXED_ROLES)) {
      expect(new Set(permissions).size).toBe(permissions.length);
    }
  });

  // Looks at the start of the name, so a future "vitals.delete" is covered as well.
  it("T2 (security): Receptionist has nothing medical, Owner has nothing about patients", () => {
    const medical = /^(medicalSummary|vitals|visits)\./;
    const aboutPatients = /^(patients|queue|practicalAlerts|appointments)\./;
    const receptionist: readonly string[] = FIXED_ROLES.Receptionist;
    const owner: readonly string[] = FIXED_ROLES.Owner;
    expect(receptionist.filter((name) => medical.test(name))).toEqual([]);
    expect(owner.filter((name) => medical.test(name) || aboutPatients.test(name))).toEqual([]);
  });

  // The strongest permission: whoever has it can hand out any role.
  it("T3 (security): only Owner and Owner-doctor can manage staff", () => {
    expect(rolesWith("staff.manage").toSorted()).toEqual([O, OD].toSorted());
  });

  // Changing something you can't see makes no sense. T1 would miss this mistake if the
  // approved table had it too.
  it.each([
    ["visits.write", "visits.view"],
    ["vitals.record", "vitals.view"],
    ["medicalSummary.edit", "medicalSummary.view"],
    ["patients.edit", "patients.view"],
    ["queue.markUrgent", "queue.view"],
  ] as const)("T15: every role with %s also has %s", (change, view) => {
    const rolesThatChange = rolesWith(change);
    // Without this, a permission that no role has would pass without checking anything.
    expect(rolesThatChange).not.toEqual([]);
    expect(rolesWith(view)).toEqual(expect.arrayContaining(rolesThatChange));
  });
});

describe("permissionSchema", () => {
  // The spelling mistake found while breaking the schema in #10.
  it("refuses a name that isn't on the list", () => {
    expect(permissionSchema.safeParse("patients.view").success).toBe(true);
    expect(permissionSchema.safeParse("patients.veiw").success).toBe(false);
  });
});
