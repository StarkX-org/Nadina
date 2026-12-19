-- $1: authenticated student account UUID
-- $2 and $3: exclusive cursor (published_at, id); use infinity and zero UUID for the first page
-- $4: validated page size plus one, from 2 to 51
WITH feed_page AS (
    SELECT candidate.id, candidate.published_at
    FROM follows.follows AS followed
    JOIN organizations.organizations AS organization
        ON organization.id = followed.organization_id AND organization.status = 'approved'
    CROSS JOIN LATERAL (
        SELECT publication.id, publication.published_at
        FROM publications.publications AS publication
        WHERE publication.organization_id = followed.organization_id
          AND publication.visibility = 'published'
          AND (publication.published_at, publication.id) < ($2::timestamptz, $3::uuid)
        ORDER BY publication.published_at DESC, publication.id DESC
        LIMIT $4::integer
    ) AS candidate
    WHERE followed.student_account_id = $1::uuid
    ORDER BY candidate.published_at DESC, candidate.id DESC
    LIMIT $4::integer
)
SELECT publication.id, publication.organization_id, publication.category, publication.title,
    publication.body, publication.external_url, publication.visibility, feed_page.published_at
FROM feed_page
JOIN publications.publications AS publication ON publication.id = feed_page.id
ORDER BY feed_page.published_at DESC, feed_page.id DESC;
