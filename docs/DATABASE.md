# Database ERD and initial schema

Migration 001 implements the schema for accounts, student profiles, organizations, publications and follows described in the proposed MVP. Identity provider selection and production database grants remain deployment decisions. [MVP scope](MVP_SCOPE.md)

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

The approved-directory index supports stable name-order pagination. Partial publication indexes support cursor scans per organization and in the followed feed. The review queue index groups by status and orders by creation time and ID. Reverse follow lookup and foreign-key indexes support joins and referential checks. Case-insensitive substring search can scan more rows than a plain directory page. Measure real search traffic before adding a text-search index.

The foreign keys use PostgreSQL's default `NO ACTION` deletion behavior. Unfollow deletes an individual association. Moderation hides a publication and keeps its review metadata. Deleting an account or organization with dependent rows requires an explicit retention and deletion workflow. An organization starts pending, and its review can transition once to approved or rejected. Compare-and-set review and unique keys protect conflicting decisions and duplicate follow or publish writes.

## Feed implementation and verification

The [review-stage feed query](../database/queries/student-feed.sql) takes the newest candidates from each followed organization before merging them into one page. This uses `publications_by_org_idx` and loads full post bodies only for the selected page. Derive the student ID from the authenticated account. For the first page, bind an infinite timestamp and the zero UUID. For later pages, bind the timestamp and ID of the last returned record from the validated opaque cursor. Fetch one extra row to determine whether to return `nextCursor`.

The local PostgreSQL 18 benchmark used 20,001 students, 5,000 organizations, 500,000 posts, and 200,001 follows. It ran short, closed-loop workloads with 64 database sessions. The first sample query considered 1,074 candidates to return 20 results. The bounded query considered 200 and produced identical ordered results across eight student and cursor combinations. Feed p95 was 256–300 ms in the two baseline runs and 1.3 ms in the bounded run. Feed p99 was 363–392 ms in the baseline runs and 118 ms in the bounded run. The local test measured direct SQL capacity. Application endpoints, deployment infrastructure and peak HTTP traffic still need end-to-end testing.

The parameterized SQL file matched the reference query in 25 additional cases covering empty feeds, first pages, continuation cursors, tied timestamps, and the supported page-size limits.

With 64 concurrent database sessions, 640 repeated follow and publish transactions produced one row per operation. A separate race with 64 conflicting approval attempts applied one decision through an atomic `UPDATE ... WHERE status = 'pending'`. At implementation, check owner and approval rules in the write transaction and compare normalized publish input when a duplicate key already exists. Reserve PostgreSQL connections for migrations and operations when allocating Npgsql pool capacity across replicas.

## Apply and recover migration 001

Run against an explicitly selected PostgreSQL 18 database with a migration role that owns the target schemas.

```sh
psql -X -d nadina_dev -f database/migrate.sql
```

The runner applies `001_initial.up.sql` and records version 001 in `nadina_migrations.applied` in the same transaction. Repeated runs skip an applied version. A transaction-scoped advisory lock serializes apply and rollback. Existing schemas created manually from the old draft need reconciliation before running migration 001. Use a fresh database for local development.

For an empty database whose latest version is 001, run `psql -X -d nadina_dev -f database/rollback-initial.sql`. The script locks the affected tables, checks they are empty, removes the initial schema and clears its ledger entry. For a populated database, take a tested backup before deployment and use a forward repair or restore the backup under the agreed recovery procedure. [Initial SQL](../database/migrations/001_initial.up.sql)

Verification on disposable PostgreSQL 18 databases covered clean apply, repeated and concurrent runs with a single ledger entry, empty rollback and reapply, and rollback refusal with rows present. Checks against the migrated tables covered role constraints, uniqueness and the parameterized feed query. The feed fixtures validated continuation across tied timestamps and excluded hidden posts and posts from unfollowed or pending organizations.
