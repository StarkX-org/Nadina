using NpgsqlTypes;
using static MobileDevSx.Organizations.ProductDatabase;

namespace MobileDevSx.Organizations;

internal sealed class FollowsStore(ProductDatabase database)
{
    private static readonly string FeedSql = ReadFeedSql();

    public async Task<bool> Follow(Guid student, Guid organizationId, CancellationToken cancel)
    {
        await using var cmd = database.Command("""
            WITH eligible AS (
                SELECT id FROM organizations.organizations
                WHERE id = $2 AND status = 'approved'
                FOR SHARE
            ), inserted AS (
                INSERT INTO follows.follows (student_account_id, organization_id)
                SELECT $1, id FROM eligible
                ON CONFLICT (student_account_id, organization_id) DO NOTHING
            )
            SELECT EXISTS (SELECT 1 FROM eligible)
            """, Arg(NpgsqlDbType.Uuid, student), Arg(NpgsqlDbType.Uuid, organizationId));
        return await cmd.ExecuteScalarAsync(cancel) is true;
    }

    public async Task Unfollow(Guid student, Guid organizationId, CancellationToken cancel)
    {
        await using var cmd = database.Command("""
            DELETE FROM follows.follows WHERE student_account_id = $1 AND organization_id = $2
            """, Arg(NpgsqlDbType.Uuid, student), Arg(NpgsqlDbType.Uuid, organizationId));
        await cmd.ExecuteNonQueryAsync(cancel);
    }

    public Task<List<Publication>> Feed(Guid student, TimePosition? cursor, int count, CancellationToken cancel) =>
        database.Many(FeedSql, PublicationStore.MapPublication, cancel, Arg(NpgsqlDbType.Uuid, student),
            Arg(NpgsqlDbType.TimestampTz, cursor?.Time ?? DateTime.MaxValue),
            Arg(NpgsqlDbType.Uuid, cursor?.Id ?? Guid.Empty), Arg(NpgsqlDbType.Integer, count));

    private static string ReadFeedSql()
    {
        using var stream = typeof(FollowsStore).Assembly.GetManifestResourceStream("Nadina.StudentFeed.sql")
            ?? throw new InvalidOperationException("The student feed query is missing from the assembly.");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
