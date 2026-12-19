CREATE EXTENSION IF NOT EXISTS pg_trgm;

SELECT n.nspname AS trigram_schema
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
WHERE e.extname = 'pg_trgm' \gset

CREATE INDEX organizations_name_search_idx
    ON organizations.organizations USING gin (name :"trigram_schema".gin_trgm_ops)
    WHERE status = 'approved';
