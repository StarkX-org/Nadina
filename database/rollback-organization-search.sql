\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(79321365, 1);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM nadina_migrations.applied WHERE version = 2)
       OR EXISTS (SELECT 1 FROM nadina_migrations.applied WHERE version > 2) THEN
        RAISE EXCEPTION 'Rollback requires migration 002 to be the latest applied version';
    END IF;
END $$;

DROP INDEX organizations.organizations_name_search_idx;
DELETE FROM nadina_migrations.applied WHERE version = 2;
COMMIT;
