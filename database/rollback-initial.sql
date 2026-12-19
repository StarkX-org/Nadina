\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(79321365, 1);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM nadina_migrations.applied WHERE version = 1)
       OR EXISTS (SELECT 1 FROM nadina_migrations.applied WHERE version > 1) THEN
        RAISE EXCEPTION 'Rollback requires migration 001 to be the latest applied version';
    END IF;
END $$;

LOCK TABLE follows.follows, publications.publications, organizations.organizations,
    identity.student_profiles, identity.accounts IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM follows.follows) OR EXISTS (SELECT 1 FROM publications.publications)
       OR EXISTS (SELECT 1 FROM organizations.organizations) OR EXISTS (SELECT 1 FROM identity.student_profiles)
       OR EXISTS (SELECT 1 FROM identity.accounts) THEN
        RAISE EXCEPTION 'Rollback requires empty tables. Restore a backup or use a forward repair for populated databases.';
    END IF;
END $$;

DROP TABLE follows.follows, publications.publications, organizations.organizations,
    identity.student_profiles, identity.accounts;
DROP SCHEMA follows, publications, organizations, identity;
DELETE FROM nadina_migrations.applied WHERE version = 1;
COMMIT;
