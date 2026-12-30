-- AlterTable
ALTER TABLE "users" ADD COLUMN     "password_hash" TEXT;

-- Written by hand: Prisma's schema can't describe CHECK rules.
-- Without it, a misspelled name such as 'patients.veiw' would be saved and silently give nothing.
-- The same list as PERMISSIONS in packages/shared/src/permissions.ts (test T5 compares them).
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_known" CHECK ("permission" IN (
    'staff.manage',
    'settings.manage',
    'revenue.view',
    'cashReport.view',
    'payments.take',
    'patients.view',
    'patients.edit',
    'appointments.manage',
    'queue.view',
    'queue.markUrgent',
    'practicalAlerts.view',
    'medicalSummary.view',
    'medicalSummary.edit',
    'vitals.view',
    'vitals.record',
    'visits.view',
    'visits.write'
));
