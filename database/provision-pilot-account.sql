\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout = '15s';

INSERT INTO identity.accounts (issuer, subject, role)
VALUES (:'pilot_issuer', :'pilot_subject', :'pilot_role')
ON CONFLICT (issuer, subject) DO NOTHING;

-- A concurrent insert, if any, is visible to this second statement.
SELECT id AS account_id, role = :'pilot_role' AS role_matches
FROM identity.accounts
WHERE issuer = :'pilot_issuer' AND subject = :'pilot_subject'
FOR SHARE
\gset

\if :role_matches
    COMMIT;
    \echo Pilot account ready: :account_id
\else
    DO $$ BEGIN
        RAISE EXCEPTION 'Pilot identity is already provisioned with a different role';
    END $$;
\endif
