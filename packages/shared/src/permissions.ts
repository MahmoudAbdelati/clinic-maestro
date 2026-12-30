import { z } from "zod";

/**
 * Every permission in the app. The code always asks "does this person have staff.manage?",
 * never "is this person an Owner?".
 *
 * The database has the same list (the CHECK rule role_permissions_permission_known), so a
 * new name also needs a migration. That migration must update the roles of existing clinics too.
 */
export const PERMISSIONS = [
  "staff.manage",
  "settings.manage",
  "revenue.view",
  "cashReport.view",
  "payments.take",
  "patients.view",
  "patients.edit",
  "appointments.manage",
  "queue.view",
  "queue.markUrgent",
  "practicalAlerts.view",
  "medicalSummary.view",
  "medicalSummary.edit",
  "vitals.view",
  "vitals.record",
  "visits.view",
  "visits.write",
] as const;

export const permissionSchema = z.enum(PERMISSIONS);
export type Permission = z.output<typeof permissionSchema>;

// Building blocks: one per kind of work. Mixed jobs are made by adding blocks together,
// so "Nurse-receptionist" can never fall behind "Nurse".

// Runs the clinic. Sees numbers, never patient names.
const MANAGEMENT = [
  "staff.manage",
  "settings.manage",
  "revenue.view",
  "cashReport.view",
] as const satisfies readonly Permission[];

// Everyone who meets patients needs to know who is here and what help they need.
const PATIENT_CONTACT = [
  "patients.view",
  "queue.view",
  "practicalAlerts.view",
] as const satisfies readonly Permission[];

const RECEPTION = [
  ...PATIENT_CONTACT,
  "patients.edit",
  "appointments.manage",
  "payments.take",
  "cashReport.view",
] as const satisfies readonly Permission[];

const NURSING = [
  ...PATIENT_CONTACT,
  "queue.markUrgent",
  "medicalSummary.view",
  "medicalSummary.edit",
  "vitals.view",
  "vitals.record",
] as const satisfies readonly Permission[];

// visits.* says what kind of thing a doctor may open. Which patients and which visits
// is a second rule, which comes with the visits feature.
const DOCTORING = [
  ...NURSING,
  "visits.view",
  "visits.write",
] as const satisfies readonly Permission[];

// Two blocks can share a permission, and a role holds each permission once.
function combine(...blocks: (readonly Permission[])[]): readonly Permission[] {
  return [...new Set(blocks.flat())];
}

/** The fixed roles of v1. Every clinic gets all of them, and clinics can't edit them. */
export const FIXED_ROLES = {
  Owner: combine(MANAGEMENT),
  "Owner-doctor": combine(MANAGEMENT, DOCTORING),
  Doctor: combine(DOCTORING),
  Nurse: combine(NURSING),
  "Nurse-receptionist": combine(NURSING, RECEPTION),
  Receptionist: combine(RECEPTION),
} as const satisfies Record<string, readonly Permission[]>;

export type FixedRoleName = keyof typeof FIXED_ROLES;
