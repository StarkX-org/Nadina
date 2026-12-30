using Npgsql;
using NpgsqlTypes;
using static MobileDevSx.Organizations.ProductDatabase;

namespace MobileDevSx.Organizations;

internal sealed class PublicationStore(ProductDatabase database)
{
    private const string Fields = "id, organization_id, category, title, body, external_url, visibility, published_at";
    private const string PublicationFields = "p.id, p.organization_id, p.category, p.title, p.body, p.external_url, p.visibility, p.published_at";

    public async Task<List<Publication>?> Posts(Guid id, TimePosition? cursor, int count, CancellationToken cancel)
    {
        // A left lateral join distinguishes an approved organization with an empty page from an invisible one.
        await using var cmd = database.Command($"""
            SELECT {PublicationFields}
            FROM organizations.organizations o
            LEFT JOIN LATERAL (
                SELECT id, organization_id, category, title, body, external_url, visibility, published_at
                FROM publications.publications
                WHERE organization_id = o.id AND visibility = 'published'
                  AND ($2 IS NULL OR (published_at, id) < ($2, $3))
                ORDER BY published_at DESC, id DESC LIMIT $4
            ) p ON true
            WHERE o.id = $1 AND o.status = 'approved'
            ORDER BY p.published_at DESC, p.id DESC
            """, Arg(NpgsqlDbType.Uuid, id), Arg(NpgsqlDbType.TimestampTz, cursor?.Time),
            Arg(NpgsqlDbType.Uuid, cursor?.Id), Arg(NpgsqlDbType.Integer, count));
        await using var reader = await cmd.ExecuteReaderAsync(cancel);
        if (!await reader.ReadAsync(cancel))
        {
            return null;
        }

        var posts = new List<Publication>();
        if (reader.IsDBNull(0))
        {
            return posts;
        }

        do { posts.Add(MapPublication(reader)); } while (await reader.ReadAsync(cancel));
        return posts;
    }

    public Task<List<AdminPublication>> AdminPublications(TimePosition? cursor, int count, CancellationToken cancel) =>
        database.Many("""
            SELECT p.id, p.organization_id, o.name, p.category, p.title, p.body, p.external_url, p.visibility, p.published_at
            FROM publications.publications p
            JOIN organizations.organizations o ON o.id = p.organization_id
            WHERE ($1 IS NULL OR (p.published_at, p.id) < ($1, $2))
            ORDER BY p.published_at DESC, p.id DESC LIMIT $3
            """, MapAdminPublication, cancel, Arg(NpgsqlDbType.TimestampTz, cursor?.Time),
            Arg(NpgsqlDbType.Uuid, cursor?.Id), Arg(NpgsqlDbType.Integer, count));

    public Task<Publication?> FindPublishedPost(Guid id, CancellationToken cancel) => database.One($"""
        SELECT {PublicationFields} FROM publications.publications p
        JOIN organizations.organizations o ON o.id = p.organization_id AND o.status = 'approved'
        WHERE p.id = $1 AND p.visibility = 'published'
        """, MapPublication, cancel, Arg(NpgsqlDbType.Uuid, id));

    public Task<Publication?> FindForModeration(Guid id, CancellationToken cancel) =>
        database.One($"SELECT {Fields} FROM publications.publications WHERE id = $1",
            MapPublication, cancel, Arg(NpgsqlDbType.Uuid, id));

    public async Task<(Publication? Post, bool Created)> Publish(Guid owner, Guid organizationId, Guid key,
        NewPublication content, CancellationToken cancel)
    {
        var created = await database.One($"""
            INSERT INTO publications.publications (organization_id, idempotency_key, category, title, body, external_url)
            SELECT o.id, $3, $4, $5, $6, $7
            FROM organizations.organizations o
            WHERE o.id = $1 AND o.owner_account_id = $2 AND o.status = 'approved'
            FOR SHARE OF o
            ON CONFLICT (organization_id, idempotency_key) DO NOTHING
            RETURNING {Fields}
            """, MapPublication, cancel, Arg(NpgsqlDbType.Uuid, organizationId), Arg(NpgsqlDbType.Uuid, owner),
            Arg(NpgsqlDbType.Uuid, key), Arg(NpgsqlDbType.Text, content.Category), Arg(NpgsqlDbType.Text, content.Title),
            Arg(NpgsqlDbType.Text, content.Body), Arg(NpgsqlDbType.Text, content.ExternalUrl));

        if (created is not null)
        {
            return (created, true);
        }

        // The INSERT may wait for a concurrent publisher. Read the winning row in a new snapshot.
        var existing = await database.One($"""
            SELECT {PublicationFields} FROM publications.publications p
            JOIN organizations.organizations o ON o.id = p.organization_id
            WHERE o.id = $1 AND o.owner_account_id = $2 AND o.status = 'approved' AND p.idempotency_key = $3
            """, MapPublication, cancel, Arg(NpgsqlDbType.Uuid, organizationId), Arg(NpgsqlDbType.Uuid, owner),
            Arg(NpgsqlDbType.Uuid, key));
        return (existing, false);
    }

    public async Task<bool> Hide(Guid admin, Guid id, CancellationToken cancel)
    {
        await using var cmd = database.Command("""
            WITH target AS (
                SELECT id FROM publications.publications WHERE id = $2
            ), hidden AS (
                UPDATE publications.publications SET visibility = 'hidden', hidden_by = $1,
                    hidden_at = GREATEST(clock_timestamp(), published_at)
                WHERE id IN (SELECT id FROM target) AND visibility = 'published'
            )
            SELECT EXISTS (SELECT 1 FROM target)
            """, Arg(NpgsqlDbType.Uuid, admin), Arg(NpgsqlDbType.Uuid, id));
        return await cmd.ExecuteScalarAsync(cancel) is true;
    }

    private static AdminPublication MapAdminPublication(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetGuid(1),
        r.GetString(2), r.GetString(3), r.GetString(4), r.GetString(5), OptionalString(r, 6), r.GetString(7), r.GetDateTime(8));

    internal static Publication MapPublication(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetGuid(1), r.GetString(2), r.GetString(3), r.GetString(4),
        OptionalString(r, 5), r.GetString(6), r.GetDateTime(7));
}
