\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(79321365, 1);

CREATE SCHEMA IF NOT EXISTS nadina_migrations;
CREATE TABLE IF NOT EXISTS nadina_migrations.applied (
    version integer PRIMARY KEY,
    name text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

SELECT EXISTS (SELECT 1 FROM nadina_migrations.applied WHERE version = 1) AS initial_applied \gset
\if :initial_applied
    \echo Nadina migration 001 already applied.
\else
    \ir migrations/001_initial.up.sql
    INSERT INTO nadina_migrations.applied (version, name) VALUES (1, 'initial');
\endif

SELECT EXISTS (SELECT 1 FROM nadina_migrations.applied WHERE version = 2) AS search_applied \gset
\if :search_applied
    \echo Nadina migration 002 already applied.
\else
    \ir migrations/002_organization_search.up.sql
    INSERT INTO nadina_migrations.applied (version, name) VALUES (2, 'organization_search');
\endif

COMMIT;
