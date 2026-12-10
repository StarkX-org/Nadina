using Npgsql;
using NpgsqlTypes;
using static MobileDevSx.Organizations.ProductDatabase;

namespace MobileDevSx.Organizations;

internal sealed class OrganizationStore(ProductDatabase database)
{
    private const string ManagedFields = "id, kind, name, description, status, created_at, reviewed_at, rejection_reason";

    public Task<CurrentAccount?> Account(string issuer, string subject, CancellationToken cancel) => database.One(
        """
        SELECT a.id, a.role, s.display_name, s.university FROM identity.accounts a
        LEFT JOIN identity.student_profiles s ON s.account_id = a.id
        WHERE a.issuer = $1 AND a.subject = $2
        """, r => new CurrentAccount(r.GetGuid(0), r.GetString(1), r.IsDBNull(2) ? null : new(r.GetString(2), r.GetString(3))),
        cancel, Arg(NpgsqlDbType.Text, issuer), Arg(NpgsqlDbType.Text, subject));

    public Task<StudentProfile?> SaveProfile(Guid id, string name, string university, CancellationToken cancel) => database.One(
        """
        INSERT INTO identity.student_profiles (account_id, display_name, university) VALUES ($1, $2, $3)
        ON CONFLICT (account_id) DO UPDATE SET display_name = EXCLUDED.display_name, university = EXCLUDED.university
        RETURNING display_name, university
        """, r => new StudentProfile(r.GetString(0), r.GetString(1)),
        cancel, Arg(NpgsqlDbType.Uuid, id), Arg(NpgsqlDbType.Text, name), Arg(NpgsqlDbType.Text, university));

    public Task<List<Organization>> Directory(Guid student, string? substring, string? kind, NamePosition? position,
        int count, CancellationToken cancel) => database.Many(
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

    public Task<Organization?> FindApproved(Guid student, Guid id, CancellationToken cancel) => database.One(
        """
        SELECT o.id, o.kind, o.name, o.description,
            EXISTS(SELECT 1 FROM follows.follows f WHERE f.student_account_id = $1 AND f.organization_id = o.id)
        FROM organizations.organizations o WHERE o.id = $2 AND o.status = 'approved'
        """, MapOrganization, cancel, Arg(NpgsqlDbType.Uuid, student), Arg(NpgsqlDbType.Uuid, id));

    public Task<ManagedOrganization?> Apply(Guid owner, string kind, string name, string? description, CancellationToken cancel) => database.One($"""
        INSERT INTO organizations.organizations (owner_account_id, kind, name, description) VALUES ($1, $2, $3, $4)
        RETURNING {ManagedFields}
        """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, owner), Arg(NpgsqlDbType.Text, kind),
        Arg(NpgsqlDbType.Text, name), Arg(NpgsqlDbType.Text, description));

    public Task<List<ManagedOrganization>> Owned(Guid owner, CancellationToken cancel) => database.Many($"""
        SELECT {ManagedFields} FROM organizations.organizations WHERE owner_account_id = $1 ORDER BY created_at, id
        """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, owner));

    public Task<ManagedOrganization?> UpdateDescription(Guid owner, Guid id, string? description, CancellationToken cancel) => database.One($"""
        UPDATE organizations.organizations SET description = $3
        WHERE owner_account_id = $1 AND id = $2 AND status = 'approved'
        RETURNING {ManagedFields}
        """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, owner), Arg(NpgsqlDbType.Uuid, id), Arg(NpgsqlDbType.Text, description));

    public Task<List<ManagedOrganization>> Queue(string status, TimePosition? cursor, int count, CancellationToken cancel) => database.Many($"""
        SELECT {ManagedFields} FROM organizations.organizations WHERE status = $1
          AND ($2 IS NULL OR (created_at, id) > ($2, $3))
        ORDER BY created_at, id LIMIT $4
        """, MapManaged, cancel, Arg(NpgsqlDbType.Text, status), Arg(NpgsqlDbType.TimestampTz, cursor?.Time),
        Arg(NpgsqlDbType.Uuid, cursor?.Id), Arg(NpgsqlDbType.Integer, count));

    public async Task<ManagedOrganization?> Decide(Guid reviewer, Guid id, string status, string? reason, CancellationToken cancel)
    {
        var changed = await database.One($"""
            UPDATE organizations.organizations SET status = $3, rejection_reason = $4,
                reviewed_at = clock_timestamp(), reviewed_by = $1
            WHERE id = $2 AND status = 'pending' RETURNING {ManagedFields}
            """, MapManaged, cancel, Arg(NpgsqlDbType.Uuid, reviewer), Arg(NpgsqlDbType.Uuid, id),
            Arg(NpgsqlDbType.Text, status), Arg(NpgsqlDbType.Text, reason));

        // A separate read gets a fresh snapshot if another request won the concurrent update.
        return changed ?? await database.One($"SELECT {ManagedFields} FROM organizations.organizations WHERE id = $1",
            MapManaged, cancel, Arg(NpgsqlDbType.Uuid, id));
    }

    private static string? SearchPattern(string? value) => value is null ? null : $"%{value.Replace("!", "!!").Replace("%", "!%").Replace("_", "!_")}%";
    private static Organization MapOrganization(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetString(1), r.GetString(2), OptionalString(r, 3), r.GetBoolean(4));
    private static ManagedOrganization MapManaged(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetString(1), r.GetString(2), OptionalString(r, 3),
        r.GetString(4), r.GetDateTime(5), r.IsDBNull(6) ? null : r.GetDateTime(6), OptionalString(r, 7));
}
