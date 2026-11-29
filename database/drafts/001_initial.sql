-- Review draft for an empty PostgreSQL 18 database.
BEGIN;

CREATE SCHEMA identity;
CREATE SCHEMA organizations;
CREATE SCHEMA publications;
CREATE SCHEMA follows;

CREATE TABLE identity.accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    issuer text NOT NULL CHECK (btrim(issuer) <> ''),
    subject text NOT NULL CHECK (btrim(subject) <> ''),
    role text NOT NULL CHECK (role IN ('student', 'publisher', 'admin')),
    UNIQUE (issuer, subject),
    UNIQUE (id, role)
);

CREATE TABLE identity.student_profiles (
    account_id uuid PRIMARY KEY,
    account_role text GENERATED ALWAYS AS ('student'::text) STORED,
    display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 100),
    university text NOT NULL CHECK (char_length(btrim(university)) BETWEEN 1 AND 150),
    FOREIGN KEY (account_id, account_role) REFERENCES identity.accounts (id, role)
);

CREATE TABLE organizations.organizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_account_id uuid NOT NULL,
    owner_role text GENERATED ALWAYS AS ('publisher'::text) STORED,
    kind text NOT NULL CHECK (kind IN ('company', 'team')),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 140),
    description text CHECK (char_length(description) <= 2000),
    status text NOT NULL DEFAULT 'pending',
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at timestamptz,
    reviewed_by uuid,
    reviewer_role text GENERATED ALWAYS AS ('admin'::text) STORED,
    rejection_reason text,
    FOREIGN KEY (owner_account_id, owner_role) REFERENCES identity.accounts (id, role),
    FOREIGN KEY (reviewed_by, reviewer_role) REFERENCES identity.accounts (id, role),
    CHECK (reviewed_at IS NULL OR reviewed_at >= created_at),
    CONSTRAINT organization_review_state CHECK (
        (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND rejection_reason IS NULL)
        OR
        (status = 'approved' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND rejection_reason IS NULL)
        OR
        (status = 'rejected' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
            AND rejection_reason IS NOT NULL AND char_length(btrim(rejection_reason)) BETWEEN 1 AND 500)
    )
);

CREATE TABLE publications.publications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations.organizations (id),
    idempotency_key uuid NOT NULL,
    category text NOT NULL CHECK (category IN ('post', 'announcement', 'course', 'training', 'event')),
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
    body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
    external_url text CHECK (char_length(external_url) <= 2048 AND external_url ~* '^https://[^[:space:]/?#]+'),
    visibility text NOT NULL DEFAULT 'published',
    published_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    hidden_by uuid,
    moderator_role text GENERATED ALWAYS AS ('admin'::text) STORED,
    hidden_at timestamptz,
    FOREIGN KEY (hidden_by, moderator_role) REFERENCES identity.accounts (id, role),
    UNIQUE (organization_id, idempotency_key),
    CHECK (hidden_at IS NULL OR hidden_at >= published_at),
    CONSTRAINT publication_visibility_state CHECK (
        (visibility = 'published' AND hidden_by IS NULL AND hidden_at IS NULL)
        OR
        (visibility = 'hidden' AND hidden_by IS NOT NULL AND hidden_at IS NOT NULL)
    )
);

CREATE TABLE follows.follows (
    student_account_id uuid NOT NULL REFERENCES identity.student_profiles (account_id),
    organization_id uuid NOT NULL REFERENCES organizations.organizations (id),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_account_id, organization_id)
);

CREATE INDEX organizations_owner_idx ON organizations.organizations (owner_account_id);
CREATE INDEX organizations_reviewer_idx ON organizations.organizations (reviewed_by) WHERE reviewed_by IS NOT NULL;
CREATE INDEX organizations_directory_idx ON organizations.organizations (name, id) WHERE status = 'approved';
CREATE INDEX organizations_queue_idx ON organizations.organizations (status, created_at, id);
CREATE INDEX publications_moderator_idx ON publications.publications (hidden_by) WHERE hidden_by IS NOT NULL;
CREATE INDEX publications_by_org_idx ON publications.publications (organization_id, published_at DESC, id DESC)
    WHERE visibility = 'published';
CREATE INDEX publications_feed_idx ON publications.publications (published_at DESC, id DESC)
    WHERE visibility = 'published';
CREATE INDEX follows_org_idx ON follows.follows (organization_id, student_account_id);

COMMIT;
