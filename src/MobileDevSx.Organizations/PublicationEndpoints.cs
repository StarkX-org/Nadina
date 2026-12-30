using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace MobileDevSx.Organizations;

public static partial class OrganizationsModule
{
    private static void MapPublications(RouteGroupBuilder api)
    {
        Map(api, "GET", "/organizations/{id}/posts", Posts, Student, requiresProfile: true);
        Map(api, "GET", "/posts/{id}", FindPost, Student, requiresProfile: true);
        Map(api, "POST", "/organizations/{id}/posts", Publish, Publisher);
        Map(api, "GET", "/admin/publications", AdminPublications, Admin);
        Map(api, "GET", "/admin/posts/{id}", FindPostForModeration, Admin);
        Map(api, "PUT", "/admin/posts/{id}/visibility", HidePost, Admin);
    }

    private static async Task<IResult> Posts(HttpContext ctx, Guid id, PublicationStore store, OrganizationCursor codec,
        CancellationToken cancel, int limit = 20, string? cursor = null)
    {
        if (!ValidLimit(limit)) return LimitError();
        var accountId = Account(ctx).AccountId;
        var filter = id.ToString("N");
        const string route = "organization-posts";
        var position = cursor is null ? null : codec.Read<TimePosition>(accountId, route, filter, cursor);
        if (cursor is not null && position is null) return CursorError();
        var items = await store.Posts(id, position, limit + 1, cancel);
        return items is null ? Results.NotFound() :
            Results.Ok(codec.Page(items, limit, accountId, route, filter, p => new TimePosition(p.PublishedAt, p.Id)));
    }

    private static async Task<IResult> FindPost(Guid id, PublicationStore store, CancellationToken cancel)
    {
        var result = await store.FindPublishedPost(id, cancel);
        return result is null ? Results.NotFound() : Results.Ok(result);
    }

    private static async Task<IResult> Publish(HttpContext context, Guid id, NewPublication body,
        PublicationStore store, CancellationToken cancel)
    {
        const string header = "Idempotency-Key";
        var keys = context.Request.Headers[header];
        if (keys.Count != 1 || !Guid.TryParseExact(keys[0], "D", out var key))
            return Invalid(header, "Provide one UUID in the Idempotency-Key header.");

        var content = new NewPublication(body.Category?.Trim(), body.Title?.Trim(), body.Body?.Trim(), body.ExternalUrl?.Trim());
        if (content.Category is not ("post" or "announcement" or "course" or "training" or "event"))
            return Invalid("category", "Choose post, announcement, course, training or event.");
        if (!ValidText(content.Title, 160)) return Invalid("title", "Provide a title of 1 to 160 characters.");
        if (!ValidText(content.Body, 5000)) return Invalid("body", "Provide a body of 1 to 5000 characters.");
        if (content.ExternalUrl is { } link &&
            (TooLong(link, 2048) || !Uri.TryCreate(link, UriKind.Absolute, out var uri) ||
             uri.Scheme != Uri.UriSchemeHttps || !uri.IsWellFormedOriginalString() || uri.UserInfo.Length != 0))
        {
            return Invalid("externalUrl", "Provide an absolute HTTPS URL of at most 2048 characters without credentials.");
        }

        var (post, created) = await store.Publish(Account(context).AccountId, id, key, content, cancel);
        if (post is null) return Results.NotFound();
        if (created) return Results.Json(post, statusCode: 201);

        var admittedContent = new NewPublication(post.Category, post.Title, post.Body, post.ExternalUrl);
        return content == admittedContent ? Results.Ok(post) : Results.Conflict();
    }

    private static async Task<IResult> AdminPublications(HttpContext context, PublicationStore store,
        OrganizationCursor codec, CancellationToken cancel, int limit = 20, string? cursor = null)
    {
        if (!ValidLimit(limit)) return LimitError();
        var accountId = Account(context).AccountId;
        const string route = "admin-publications";
        const string filter = "all";
        var position = cursor is null ? null : codec.Read<TimePosition>(accountId, route, filter, cursor);
        if (cursor is not null && position is null) return CursorError();
        var items = await store.AdminPublications(position, limit + 1, cancel);
        return Results.Ok(codec.Page(items, limit, accountId, route, filter, p => new TimePosition(p.PublishedAt, p.Id)));
    }

    private static async Task<IResult> FindPostForModeration(Guid id, PublicationStore store, CancellationToken cancel)
    {
        var post = await store.FindForModeration(id, cancel);
        return post is null ? Results.NotFound() : Results.Ok(post);
    }

    private static async Task<IResult> HidePost(HttpContext context, Guid id, PublicationVisibility body,
        PublicationStore store, CancellationToken cancel)
    {
        if (body.Visibility != "hidden") return Invalid("visibility", "Use hidden.");
        var exists = await store.Hide(Account(context).AccountId, id, cancel);
        return exists ? Results.NoContent() : Results.NotFound();
    }
}
