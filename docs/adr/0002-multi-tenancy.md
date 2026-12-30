# ADR 0002: Many clinics in one database

- **Status:** accepted
- **Date:** 2026-12-26
- **Issue:** [#10](https://github.com/MahmoudAbdelati/clinic-maestro/issues/10)
- **Diagram:** [database.md](../database.md)

An ADR (architecture decision record) is a short note about one big decision: why we made it, what else we considered and what we lose.

## Context

Clinic Maestro serves many clinics. One person can work in several of them, with a different role in each: owner of one clinic, only a doctor in another. No clinic may ever see or use another clinic's data.

The code must check **permissions** (`patients.view`), never role names ("Doctor"), so that adding or changing a role doesn't mean changing every check. In v1 every clinic gets the same fixed roles and can't edit them. The roles are still saved per clinic, so clinics could shape their own later.

_Updated 2026-12-29 ([#12](https://github.com/MahmoudAbdelati/clinic-maestro/issues/12)): this section used to say that clinics shape their own roles._

## Decision

1. **One shared database.** Every clinic-owned table has a required `organizationId`. Required matters: PostgreSQL skips a foreign key check when one of its columns is empty.
2. **One `User` per person.** Working in a clinic is a `Membership` row, which holds the role and the status.
3. **One role per person in each clinic.** An owner who is also a doctor gets one role with both sets of permissions.
4. **The database refuses links between clinics.** `Membership` and `RolePermission` point to `Role` with two columns, `(organizationId, roleId)`, not only `roleId`. This is a composite foreign key.
5. **Deletes are refused while a row is in use.** Staff who leave become `DISABLED`, so old records keep their author. This last part is a rule for the app: the database still allows deleting a membership row. Only a role's permission rows are deleted with it, because they are a part of the role.
6. **Updates never spread to other tables** (`onUpdate: Restrict`). With Prisma 7's default, `Cascade` (seen in the SQL that 7.10.1 generates), moving a role to another clinic would silently move its members too.
7. **Emails are stored in lowercase**, checked by the database. Prisma's schema can't describe this rule, so it is written by hand in the migration.

## Options considered

### One shared database, or one per clinic?

|                             | **One shared database (chosen)**                             | One database per clinic                          |
| --------------------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| Schema updates and backups  | Done once                                                    | Done for every clinic, so they must be automated |
| A person in several clinics | One login, one `User` row                                    | Needs an extra shared database for logins        |
| A query forgets the clinic  | Can show every clinic's data                                 | The mistake stays inside one clinic              |
| One very busy clinic        | Can slow down the others                                     | Usually affects only itself                      |
| Restoring one clinic        | Restore to a separate place, then copy only that clinic back | Restore that clinic's database                   |

**Why shared:** one person works in several clinics with one login, and one developer maintains everything. Hosting price is not a strong reason at our size: Neon's Free plan allows 100 projects (checked 2026-12-28). Neon prefers a project per customer when possible, but says a shared schema can be a good start for a new app.

**When to change our mind:** a clinic that must have its own database by law or contract, needs its own backup rules, or is big enough to slow down the others. Both can live together: most clinics shared, a special one separate.

### How to store roles

| Option                                                               | Why not                                                                                       |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| A. A fixed `role` value on `Membership`                              | Clinics could never make their own roles without a data migration                             |
| **B. `Role` + `RolePermission` tables per clinic (chosen)**          |                                                                                               |
| C. Everything at once (branches, settings, permission table, tokens) | Nothing uses those tables yet, so their columns would be guesses. They come with their issues |
| Several roles per person                                             | One more table, and you must add up all the roles to know what someone can do                 |

## What we lose

- **Weaker separation than one database per clinic.** Clinics are kept apart by rules and code, so one mistake can affect all of them.
- **Combined roles need care.** Each mixed job needs its own role, such as "Owner-doctor". In v1 these are built from shared blocks in `packages/shared`, so a new doctor permission reaches both "Doctor" and "Owner-doctor". If mixed jobs turn out to be common, we can add a membership-role table and copy the existing roles into it.
- **Wrong links are blocked, wrong reading is not.** A query that forgets `organizationId` still returns every clinic's rows. That is issue #18, which also decides when to add Row-Level Security (PostgreSQL itself hides other clinics' rows).
- **A new permission needs a migration**, because the database checks the names too (since #12). The migration must also update the roles of existing clinics.
- **Really deleting a clinic takes several steps**, on purpose.

## How it is tested

`apps/api/test/tenant-schema.e2e-spec.ts` runs against a real PostgreSQL. Each "refused" test checks the name of the rule that refused the row.

## Sources

- [PostgreSQL 18: constraints](https://www.postgresql.org/docs/18/ddl-constraints.html): composite foreign keys, `RESTRICT` or `CASCADE`, indexing the linking columns
- [OWASP: authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html): deny by default, limits of roles
- [OWASP: multi-tenant security](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html): isolation in a shared database
- [Microsoft: storage and data in multitenant solutions](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data): shared or separate databases, restoring one tenant, busy tenants
- [Neon: multitenancy](https://neon.com/docs/guides/multitenancy) and [plans](https://neon.com/docs/introduction/plans): a project per customer, Free plan limits
