using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace MobileDevSx.Organizations;

public static partial class OrganizationsModule
{
    private static void MapFollows(RouteGroupBuilder api)
    {
        Map(api, "PUT", "/me/follows/{organizationId}", Follow, Student, requiresProfile: true);
        Map(api, "DELETE", "/me/follows/{organizationId}", Unfollow, Student, requiresProfile: true);
        Map(api, "GET", "/me/feed", Feed, Student, requiresProfile: true);
    }

    private static async Task<IResult> Follow(HttpContext context, Guid organizationId, FollowsStore store, CancellationToken cancel)
    {
        var followed = await store.Follow(Account(context).AccountId, organizationId, cancel);
        return followed ? Results.NoContent() : Results.NotFound();
    }

    private static async Task<IResult> Unfollow(HttpContext context, Guid organizationId, FollowsStore store, CancellationToken cancel)
    {
        await store.Unfollow(Account(context).AccountId, organizationId, cancel);
        return Results.NoContent();
    }

    private static async Task<IResult> Feed(HttpContext context, FollowsStore store, OrganizationCursor codec,
        CancellationToken cancel, int limit = 20, string? cursor = null)
    {
        if (!ValidLimit(limit)) return LimitError();
        var accountId = Account(context).AccountId;
        const string route = "student-feed";
        var position = cursor is null ? null : codec.Read<TimePosition>(accountId, route, string.Empty, cursor);
        if (cursor is not null && position is null) return CursorError();
        var items = await store.Feed(accountId, position, limit + 1, cancel);
        return Results.Ok(codec.Page(items, limit, accountId, route, string.Empty, p => new TimePosition(p.PublishedAt, p.Id)));
    }
}
