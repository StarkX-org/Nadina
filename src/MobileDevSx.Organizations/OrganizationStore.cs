using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using NpgsqlTypes;

namespace MobileDevSx.Organizations;

internal sealed class OrganizationStore(IServiceProvider services)
{
    private const string ManagedFields = "id, kind, name, description, status, created_at, reviewed_at, rejection_reason";
    private const string PublicationFields = "p.id, p.organization_id, p.category, p.title, p.body, p.external_url, p.visibility, p.published_at";
    private NpgsqlDataSource Database => services.GetRequiredService<NpgsqlDataSource>();
    public bool IsConfigured => services.GetService<NpgsqlDataSource>() is not null;

    public Task<CurrentAccount?> Account(string issuer, string subject, CancellationToken cancel) => One(
        """
        SELECT a.id, a.role, s.display_name, s.university FROM identity.accounts a
        LEFT JOIN identity.student_profiles s ON s.account_id = a.id
        WHERE a.issuer = $1 AND a.subject = $2
        """, r => new CurrentAccount(r.GetGuid(0), r.GetString(1), r.IsDBNull(2) ? null : new(r.GetString(2), r.GetString(3))),
        cancel, Arg(NpgsqlDbType.Text, issuer), Arg(NpgsqlDbType.Text, subject));

    public Task<StudentProfile?> SaveProfile(Guid id, string name, string university, CancellationToken cancel) => One(
        """
        INSERT INTO identity.student_profiles (account_id, display_name, university) VALUES ($1, $2, $3)
        ON CONFLICT (account_id) DO UPDATE SET display_name = EXCLUDED.display_name, university = EXCLUDED.university
        RETURNING display_name, university
        """, r => new StudentProfile(r.GetString(0), r.GetString(1)),
        cancel, Arg(NpgsqlDbType.Uuid, id), Arg(NpgsqlDbType.Text, name), Arg(NpgsqlDbType.Text, university));

    public Task<List<Organization>> Directory(Guid student, string? substring, string? kind, NamePosition? position,
        int count, CancellationToken cancel) => Many(
        """
        SELECT o.id, o.kind, o.name, o.description,
            EXISTS(SELECT 1 FROM follows.follows f WHERE f.student_account_id = $1 AND f.organization_id = o.id)
        FROM organizations.organizations o
        WHERE o.status = 'approved' AND ($2 IS NULL OR o.name ILIKE $2 ESCAPE '!')
          AND ($3 IS NULL OR o.kind = $3) AND ($4 IS NULL OR (o.name, o.id) > ($4, $5))
        ORDER BY o.name, o.id LIMIT $6
        """, MapOrganization, cancel, Arg(NpgsqlDbType.Uuid, student), Arg(NpgsqlDbType.Text, SearchPattern(substring)),
        Arg(NpgsqlDbType.Text, kind), Arg(NpgsqlDbType.Text, position?.Name), Arg(NpgsqlDbType.Uuid, position?.Id),
        Arg(NpgsqlDbType.Integer, count));

    public Task<Organization?> FindApproved(Guid student, Guid id, CancellationToken cancel) => One(
        """
        SELECT o.id, o.kind, o.name, o.description,
            EXISTS(SELECT 1 FROM follows.follows f WHERE f.student_account_id = $1 AND f.organization_id = o.id)
        FROM organizations.organizations o WHERE o.id = $2 AND o.status = 'approved'
        """, MapOrganization, cancel, Arg(NpgsqlDbType.Uuid, student), Arg(NpgsqlDbType.Uuid, id));

    public async Task<List<Publication>?> Posts(Guid id, TimePosition? cursor, int count, CancellationToken cancel)
    {
        // A left lateral join distinguishes an approved organization with an empty page from an invisible one.
        await using var cmd = Command($"""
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

    public async Task<bool> HidePublication(Guid admin, Guid id, CancellationToken cancel)
    {
        await using var command = Command("""
            UPDATE publications.publications SET visibility = 'hidden', hidden_by = $1, hidden_at = clock_timestamp()
            WHERE id = $2 AND visibility = 'published'
            """, Arg(NpgsqlDbType.Uuid, admin), Arg(NpgsqlDbType.Uuid, id));
        if (await command.ExecuteNonQueryAsync(cancel) == 1) return true;
        return await One("SELECT id FROM publications.publications WHERE id = $1 AND visibility = 'hidden'",
            r => r.GetGuid(0), cancel, Arg(NpgsqlDbType.Uuid, id)) is not null;
    }

    public Task<List<AdminPublication>> AdminPublications(TimePosition? cursor, int count, CancellationToken cancel) => Many("""
        SELECT p.id, p.organization_id, o.name, p.category, p.title, p.body, p.external_url, p.visibility, p.published_at
        FROM publications.publications p JOIN organizations.organizations o ON o.id = p.organization_id
        WHERE ($1 IS NULL OR (p.published_at, p.id) < ($1, $2))
        ORDER BY p.published_at DESC, p.id DESC LIMIT $3
        """, MapAdminPublication, cancel, Arg(NpgsqlDbType.TimestampTz, cursor?.Time),
        Arg(NpgsqlDbType.Uuid, cursor?.Id), Arg(NpgsqlDbType.Integer, count));

    public Task<Publication?> FindPublishedPost(Guid id, CancellationToken cancel) => One($"""
        SELECT {PublicationFields} FROM publications.publications p
        JOIN organizations.organizations o ON o.id = p.organization_id AND o.status = 'approved'
        WHERE p.id = $1 AND p.visibility = 'published'
        """, MapPublication, cancel, Arg(NpgsqlDbType.Uuid, id));

    public Task<ManagedOrganization?> Apply(Guid owner, string kind, string name, string? description, CancellationToken cancel) => One($"""
        INSERT INTO organizations.organizations (owner_account_id, kind, name, description) VALUES ($1, $2, $3, $4)
        RETURNING {ManagedFields}
        """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, owner), Arg(NpgsqlDbType.Text, kind),
        Arg(NpgsqlDbType.Text, name), Arg(NpgsqlDbType.Text, description));

    public Task<List<ManagedOrganization>> Owned(Guid owner, CancellationToken cancel) => Many($"""
        SELECT {ManagedFields} FROM organizations.organizations WHERE owner_account_id = $1 ORDER BY created_at, id
        """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, owner));

    public Task<ManagedOrganization?> UpdateDescription(Guid owner, Guid id, string? description, CancellationToken cancel) => One($"""
        UPDATE organizations.organizations SET description = $3
        WHERE owner_account_id = $1 AND id = $2 AND status = 'approved'
        RETURNING {ManagedFields}
        """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, owner), Arg(NpgsqlDbType.Uuid, id), Arg(NpgsqlDbType.Text, description));

    public Task<List<ManagedOrganization>> Queue(string status, TimePosition? cursor, int count, CancellationToken cancel) => Many($"""
        SELECT {ManagedFields} FROM organizations.organizations WHERE status = $1
          AND ($2 IS NULL OR (created_at, id) > ($2, $3))
        ORDER BY created_at, id LIMIT $4
        """, MapManaged, cancel, Arg(NpgsqlDbType.Text, status), Arg(NpgsqlDbType.TimestampTz, cursor?.Time),
        Arg(NpgsqlDbType.Uuid, cursor?.Id), Arg(NpgsqlDbType.Integer, count));

    public async Task<ManagedOrganization?> Decide(Guid reviewer, Guid id, string status, string? reason, CancellationToken cancel)
    {
        var changed = await One($"""
            UPDATE organizations.organizations SET status = $3, rejection_reason = $4,
                reviewed_at = clock_timestamp(), reviewed_by = $1
            WHERE id = $2 AND status = 'pending' RETURNING {ManagedFields}
            """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, reviewer), Arg(NpgsqlDbType.Uuid, id),
            Arg(NpgsqlDbType.Text, status), Arg(NpgsqlDbType.Text, reason));

        // A separate read gets a fresh snapshot if another request won the concurrent update.
        return changed ?? await One($"SELECT {ManagedFields} FROM organizations.organizations WHERE id = $1",
            MapManaged, cancel, Arg(NpgsqlDbType.Uuid, id));
    }

    private async Task<T?> One<T>(string sql, Func<NpgsqlDataReader, T> map, CancellationToken cancel,
        params NpgsqlParameter[] parameters) where T : class
    {
        await using var cmd = Command(sql, parameters);
        await using var reader = await cmd.ExecuteReaderAsync(cancel);
        return await reader.ReadAsync(cancel) ? map(reader) : null;
    }

    private async Task<List<T>> Many<T>(string sql, Func<NpgsqlDataReader, T> map, CancellationToken cancel,
        params NpgsqlParameter[] parameters)
    {
        await using var cmd = Command(sql, parameters);
        await using var reader = await cmd.ExecuteReaderAsync(cancel);
        var rows = new List<T>();
        while (await reader.ReadAsync(cancel)) { rows.Add(map(reader)); }
        return rows;
    }

    private NpgsqlCommand Command(string sql, params NpgsqlParameter[] parameters)
    {
        var cmd = Database.CreateCommand(sql);
        cmd.Parameters.AddRange(parameters);
        return cmd;
    }

    private static NpgsqlParameter Arg(NpgsqlDbType type, object? value) => new() { NpgsqlDbType = type, Value = value ?? DBNull.Value };
    private static string? SearchPattern(string? value) => value is null ? null : $"%{value.Replace("!", "!!").Replace("%", "!%").Replace("_", "!_")}%";
    private static string? OptionalString(NpgsqlDataReader r, int ordinal) => r.IsDBNull(ordinal) ? null : r.GetString(ordinal);
    private static Organization MapOrganization(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetString(1), r.GetString(2), OptionalString(r, 3), r.GetBoolean(4));
    private static ManagedOrganization MapManaged(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetString(1), r.GetString(2), OptionalString(r, 3),
        r.GetString(4), r.GetDateTime(5), r.IsDBNull(6) ? null : r.GetDateTime(6), OptionalString(r, 7));
    private static Publication MapPublication(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetGuid(1), r.GetString(2), r.GetString(3), r.GetString(4),
        OptionalString(r, 5), r.GetString(6), r.GetDateTime(7));
    private static AdminPublication MapAdminPublication(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetGuid(1), r.GetString(2),
        r.GetString(3), r.GetString(4), r.GetString(5), OptionalString(r, 6), r.GetString(7), r.GetDateTime(8));
}
