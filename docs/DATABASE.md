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

The approved-directory B-tree index supports stable name-order pagination. Migration 002 adds a partial GIN trigram index for case-insensitive name search on approved organizations. Partial publication indexes support cursor scans per organization and in the followed feed. The review queue index groups by status and orders by creation time and ID. Reverse follow lookup and foreign-key indexes support joins and referential checks.

The foreign keys use PostgreSQL's default `NO ACTION` deletion behavior. Unfollow deletes an individual association. Moderation hides a publication and keeps its review metadata. Deleting an account or organization with dependent rows requires an explicit retention and deletion workflow. An organization starts pending, and its review can transition once to approved or rejected. Compare-and-set review and unique keys protect conflicting decisions and duplicate follow or publish writes.

## Feed implementation and verification

`GET /api/v1/me/feed` runs the [embedded feed query](../database/queries/student-feed.sql). It takes the newest candidates from each followed organization before merging them into one page. This uses `publications_by_org_idx` and loads full post bodies only for the selected page. The student ID comes from the authenticated account. The first page uses an infinite timestamp and the zero UUID. Later pages use the timestamp and ID from the validated opaque cursor. The server fetches one extra row to determine whether to return `nextCursor`.

The local PostgreSQL 18 benchmark used 20,001 students, 5,000 organizations, 500,000 posts, and 200,001 follows. It ran short, closed-loop workloads with 64 database sessions. The first sample query considered 1,074 candidates to return 20 results. The bounded query considered 200 and produced identical ordered results across eight student and cursor combinations. Feed p95 was 256–300 ms in the two baseline runs and 1.3 ms in the bounded run. Feed p99 was 363–392 ms in the baseline runs and 118 ms in the bounded run. The local test measured direct SQL capacity. Application endpoints, deployment infrastructure and peak HTTP traffic still need end-to-end testing.

The parameterized SQL file matched the reference query in 25 additional cases covering empty feeds, first pages, continuation cursors, tied timestamps, and the supported page-size limits.

With 64 concurrent database sessions, 640 repeated follow and publish transactions produced one row per operation. A separate race with 64 conflicting approval attempts applied one decision through an atomic `UPDATE ... WHERE status = 'pending'`. The HTTP paths check approval and ownership within the write statement. The publish path uses a fresh read after a key conflict to compare the normalized request with the stored post. Hide updates only a published row so retries preserve the original audit metadata. PostgreSQL-backed HTTP integration tests cover parallel follow and publish retries, feed ordering, and moderation visibility. Reserve PostgreSQL connections for migrations and operations when allocating Npgsql pool capacity across replicas.

## Apply and recover migrations

Run against an explicitly selected PostgreSQL 18 database with a migration role that owns the target schemas. The role needs permission to create `pg_trgm`, or the database operator can install it before the migration. The runner supports installations where the extension lives outside `public`.

```sh
psql -X -d nadina_dev -f database/migrate.sql
```

The runner records each migration in `nadina_migrations.applied` in the same transaction as its schema changes. Repeated runs skip applied versions. A transaction-scoped advisory lock serializes apply and rollback. Existing schemas created manually from the old draft need reconciliation before running migration 001. Use a fresh database for local development.

Migration 002 builds the index transactionally and can block organization writes while it builds. Schedule the migration when the write interruption is acceptable. Run `psql -X -d nadina_dev -f database/rollback-organization-search.sql` to undo version 002. This drops the index and clears its ledger entry while retaining `pg_trgm` and all rows. [Search migration](../database/migrations/002_organization_search.up.sql)

For an empty database whose latest version is 001, run `psql -X -d nadina_dev -f database/rollback-initial.sql`. The script locks the affected tables, checks they are empty, removes the initial schema and clears its ledger entry. For a populated database, take a tested backup before deployment and use a forward repair or restore the backup under the agreed recovery procedure. [Initial SQL](../database/migrations/001_initial.up.sql)

Verification on disposable PostgreSQL 18 databases covered clean apply, repeated and concurrent runs for version 001, empty rollback and reapply, and refusal to roll back 001 with rows present. Version 002 was verified through initial apply, repeat, rollback and reapply with `pg_trgm` installed in a separate schema. Checks against the migrated tables covered role constraints and uniqueness. The feed fixtures validated continuation across tied timestamps and excluded hidden posts and posts from unfollowed or pending organizations.

## Local HTTP load verification

Tested one Release ASP.NET Core instance on Kestrel over loopback HTTP against PostgreSQL 18 on the same Windows host (Core i7-12650H, 16 logical CPUs, about 24 GiB RAM). The app validated signed test JWTs against test issuer metadata and used an Npgsql pool capped at 32 connections. Fixtures contained 4,000 students, 50,000 approved organizations, 2,000 pending applications, 250,000 posts and 80,000 follows.

Closed-loop virtual clients made one request at a time. The request mix was 40% directory, 20% selective name search, 15% organization detail, 20% organization posts and 5% admin queue reads. Each comparison used a 5-second warm-up followed by 12-second stages. These are local observations from one run in each configuration.

| Simultaneous clients | Before index req/s | After index req/s | Before index p95 | After index p95 |
| --- | ---: | ---: | ---: | ---: |
| 8 | 1,290 | 2,618 | 32.9 ms | 6.5 ms |
| 32 | 1,476 | 3,810 | 57.7 ms | 15.1 ms |
| 64 | 1,517 | 3,609 | 91.6 ms | 30.8 ms |
| 128 | 1,563 | 3,227 | 126.9 ms | 56.8 ms |

Neither run recorded HTTP or transport errors in the measured stages. At 128 clients the search route's p95 fell from 148.3 ms to 60.9 ms. A representative `EXPLAIN (ANALYZE, BUFFERS)` used a sequential scan before (about 22 ms) and the trigram index afterward (about 3 ms). Search terms with few usable trigrams may still scan more rows. [PostgreSQL trigram indexing](https://www.postgresql.org/docs/18/pgtrgm.html)

A separate two-minute run with the index and 128 simultaneous clients completed 428,962 successful requests at approximately 3,575 requests per second, with 54.1 ms p95, 69.6 ms p99 and zero HTTP or transport errors. PostgreSQL reported 32 API connections in a snapshot taken during the run.

The measured workload covered authenticated reads over local HTTP. Production capacity still depends on the deployed resources, network, traffic mix and dataset. Verify peak arrival rates, bursts, sustained mixed reads and writes, TLS and ingress, and the selected identity provider in staging. Budget database connections across replicas and leave capacity for migrations and operations. [Npgsql pool configuration](https://www.npgsql.org/doc/connection-string-parameters.html#pooling)
