# Database ERD and initial schema

**Review status:** Design draft based on the [proposed MVP](MVP_SCOPE.md). Review scope and identity decisions before adopting the migration. The health checker works with an empty PostgreSQL database.

```mermaid
erDiagram
  ACCOUNTS ||--o| STUDENT_PROFILES : has
  ACCOUNTS ||--o{ ORGANIZATIONS : owns
  ACCOUNTS o|--o{ ORGANIZATIONS : reviews
  ORGANIZATIONS ||--o{ PUBLICATIONS : publishes
  STUDENT_PROFILES ||--o{ FOLLOWS : creates
  ORGANIZATIONS ||--o{ FOLLOWS : receives
  ACCOUNTS o|--o{ PUBLICATIONS : hides
  ACCOUNTS {
    uuid id PK
    text issuer UK
    text subject UK
    text role
  }
  STUDENT_PROFILES {
    uuid account_id PK,FK
    text display_name
    text university
  }
  ORGANIZATIONS {
    uuid id PK
    uuid owner_account_id FK
    uuid reviewed_by FK
    text kind
    text name
    text description
    text status
    text rejection_reason
    timestamptz created_at
    timestamptz reviewed_at
  }
  PUBLICATIONS {
    uuid id PK
    uuid organization_id FK
    uuid idempotency_key
    text category
    text title
    text body
    text external_url
    text visibility
    timestamptz published_at
    uuid hidden_by FK
    timestamptz hidden_at
  }
  FOLLOWS {
    uuid student_account_id PK,FK
    uuid organization_id PK,FK
    timestamptz created_at
  }
```

## Data ownership and invariants

- **Identity** owns accounts and student profiles. `(issuer, subject)` is a composite unique key. Accounts hold application roles and the external identity pair. Passwords and tokens belong with the identity provider. The database enforces the student, publisher and admin role on role-specific references.
- **Organizations** owns company and team profiles, owner references and review outcomes. Approval or rejection updates one pending record, with a reviewer and timestamp. Only a rejected record can contain a rejection reason, and it must have one. Ownership changes are outside the pilot.
- **Publications** owns publication rows. The API checks caller ownership and organization approval in the write transaction. A unique key on `(organization_id, idempotency_key)` protects retries. A hidden item has actor and timestamp. The module compares retries with the stored create fields, which remain immutable in the MVP.
- **Follows** owns the relationship between a student profile and an organization. The composite primary key prevents duplicates. The API requires the organization to be approved when following. The feed reads across follows, organizations and publications, filtering for approved and published rows. Publication visibility changes take effect on every subsequent read.

The approved-directory index supports stable name-order pagination. Partial publication indexes support cursor scans per organization and in the followed feed. The review queue index groups by status and orders by creation time and ID. Reverse follow lookup and foreign-key indexes support joins and referential checks. Start with case-insensitive substring search and measure real workloads before adding a text-search index.

## Feed implementation and verification

The [review-stage feed query](../database/queries/student-feed.sql) takes the newest candidates from each followed organization before merging them into one page. This uses `publications_by_org_idx` and loads full post bodies only for the selected page. Derive the student ID from the authenticated account. For the first page, bind an infinite timestamp and the zero UUID. For later pages, bind the timestamp and ID of the last returned record from the validated opaque cursor. Fetch one extra row to determine whether to return `nextCursor`.

The local PostgreSQL 18 benchmark used 20,001 students, 5,000 organizations, 500,000 posts, and 200,001 follows. It ran short, closed-loop workloads with 64 database sessions. The first sample query considered 1,074 candidates to return 20 results. The bounded query considered 200 and produced identical ordered results across eight student and cursor combinations. Feed p95 was 256–300 ms in the two baseline runs and 1.3 ms in the bounded run. Feed p99 was 363–392 ms in the baseline runs and 118 ms in the bounded run. The local test measured direct SQL capacity. Application endpoints, deployment infrastructure and peak HTTP traffic still need end-to-end testing.

The parameterized SQL file matched the reference query in 25 additional cases covering empty feeds, first pages, continuation cursors, tied timestamps, and the supported page-size limits.

With 64 concurrent database sessions, 640 repeated follow and publish transactions produced one row per operation. A separate race with 64 conflicting approval attempts applied one decision through an atomic `UPDATE ... WHERE status = 'pending'`. At implementation, check owner and approval rules in the write transaction and compare normalized publish input when a duplicate key already exists. Reserve PostgreSQL connections for migrations and operations when allocating Npgsql pool capacity across replicas.

## Draft migration

[001_initial.sql](../database/drafts/001_initial.sql) is a transactional, one-time draft for a new PostgreSQL 18 database. To inspect the database design, apply it with `psql -X -v ON_ERROR_STOP=1 -f database/drafts/001_initial.sql` against an explicitly selected disposable database. The file creates no real user records. Production migration ownership, deployment policy and database grants belong in the signed-off implementation plan.
