# Database

The tables and how they are linked (an ERD, entity relationship diagram). The source of truth is [`schema.prisma`](../apps/api/prisma/schema.prisma); update this page when it changes. The reasons are in [ADR 0002](adr/0002-multi-tenancy.md).

```mermaid
erDiagram
    ORGANIZATION ||--o{ ROLE : "has"
    ORGANIZATION ||--o{ MEMBERSHIP : "has"
    USER ||--o{ MEMBERSHIP : "works through"
    ROLE ||--o{ MEMBERSHIP : "given to (same clinic only)"
    ROLE ||--o{ ROLE_PERMISSION : "contains (same clinic only)"

    ORGANIZATION {
        uuid id PK
        text name
    }
    USER {
        uuid id PK
        text email UK "always lowercase"
        text name
        text password_hash "empty = no password set yet"
    }
    ROLE {
        uuid id PK
        uuid organization_id FK
        text name "unique in the clinic"
    }
    ROLE_PERMISSION {
        uuid organization_id PK, FK
        uuid role_id PK, FK
        text permission PK "only names from the shared list"
    }
    MEMBERSHIP {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK "once per clinic"
        uuid role_id FK
        enum status "ACTIVE or DISABLED"
    }
```

Every clinic gets the same fixed roles. Which role may do what is in [`permissions.ts`](../packages/shared/src/permissions.ts).

Every table except `ROLE_PERMISSION` also has `created_at` and `updated_at`.

**PK** = primary key (identifies the row), **FK** = foreign key (points to another table), **UK** = unique (no duplicates).
