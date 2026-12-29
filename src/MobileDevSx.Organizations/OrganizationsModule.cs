using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace MobileDevSx.Organizations;

public static class OrganizationsModule
{
    private const string Student = "student";
    private const string Publisher = "publisher";
    private const string Admin = "admin";
    private static readonly object AccountKey = new();

    public static IServiceCollection AddOrganizations(this IServiceCollection services)
    {
        services.AddSingleton<OrganizationStore>();
        services.AddSingleton<OrganizationCursor>();
        return services;
    }

    public static void MapOrganizations(this IEndpointRouteBuilder endpoints)
    {
        var api = endpoints.MapGroup("/api/v1").RequireAuthorization();
        Map(api, "GET", "/me", (HttpContext ctx) => Results.Ok(Account(ctx)));
        Map(api, "PUT", "/me/student-profile", SaveProfile, Student);
        Map(api, "GET", "/organizations", Directory, Student, requiresProfile: true);
        Map(api, "GET", "/organizations/{id}", FindOrganization, Student, requiresProfile: true);
        Map(api, "GET", "/organizations/{id}/posts", Posts, Student, requiresProfile: true);
        Map(api, "GET", "/posts/{id}", FindPost, Student, requiresProfile: true);
        Map(api, "GET", "/me/organizations", Owned, Publisher);
        Map(api, "POST", "/organizations", Apply, Publisher);
        Map(api, "PATCH", "/organizations/{id}", UpdateDescription, Publisher);
        Map(api, "GET", "/admin/organizations", Queue, Admin);
        Map(api, "GET", "/admin/publications", AdminPublications, Admin);
        Map(api, "PUT", "/admin/posts/{id}/visibility", HidePublication, Admin);
        Map(api, "PUT", "/admin/organizations/{id}/decision", Decide, Admin);
    }

    private static void Map(RouteGroupBuilder api, string method, string path, Delegate handler,
        string? requiredRole = null, bool requiresProfile = false)
    {
        api.MapMethods(path, [method], handler).AddEndpointFilter(async (invocation, next) =>
        {
            var context = invocation.HttpContext;
            var issuer = context.User.FindFirst("iss")?.Value;
            var subject = context.User.FindFirst("sub")?.Value;
            if (string.IsNullOrWhiteSpace(issuer) || string.IsNullOrWhiteSpace(subject))
            {
                return Results.Challenge();
            }

            var store = context.RequestServices.GetRequiredService<OrganizationStore>();
            if (!store.IsConfigured)
            {
                return Results.Problem(statusCode: 503, title: "Service unavailable");
            }

            var account = await store.Account(issuer, subject, context.RequestAborted);
            if (account is null || (requiredRole is not null && account.Role != requiredRole) ||
                (requiresProfile && account.StudentProfile is null))
            {
                return Results.Forbid();
            }

            context.Items[AccountKey] = account;
            return await next(invocation);
        });
    }

    private static async Task<IResult> SaveProfile(HttpContext ctx, StudentProfile body, OrganizationStore store, CancellationToken cancel)
    {
        var name = body.DisplayName?.Trim();
        var university = body.University?.Trim();
        if (!ValidText(name, 100)) return Invalid("displayName", "Provide a display name of 1 to 100 characters.");
        if (!ValidText(university, 150)) return Invalid("university", "Provide a university name of 1 to 150 characters.");
        return Results.Ok(await store.SaveProfile(Account(ctx).AccountId, name!, university!, cancel));
    }

    private static async Task<IResult> Directory(HttpContext ctx, OrganizationStore store, OrganizationCursor codec,
        CancellationToken cancel, string? q = null, string? kind = null, int limit = 20, string? cursor = null)
    {
        q = q?.Trim();
        if (q is not null && !ValidText(q, 100)) return Invalid("q", "Provide a search term of 1 to 100 characters.");
        if (kind is not null && kind is not ("company" or "team")) return Invalid("kind", "Choose company or team.");
        if (!ValidLimit(limit)) return LimitError();
        var accountId = Account(ctx).AccountId;
        var filter = $"{kind}:{q}";
        const string route = "directory";
        var position = cursor is null ? null : codec.Read<NamePosition>(accountId, route, filter, cursor);
        if (cursor is not null && position is null) return CursorError();
        var items = await store.Directory(accountId, q, kind, position, limit + 1, cancel);
        return Results.Ok(codec.Page(items, limit, accountId, route, filter, o => new NamePosition(o.Name, o.Id)));
    }

    private static async Task<IResult> FindOrganization(HttpContext ctx, Guid id, OrganizationStore store, CancellationToken cancel)
    {
        var result = await store.FindApproved(Account(ctx).AccountId, id, cancel);
        return result is null ? Results.NotFound() : Results.Ok(result);
    }

    private static async Task<IResult> Posts(HttpContext ctx, Guid id, OrganizationStore store, OrganizationCursor codec,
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

    private static async Task<IResult> FindPost(Guid id, OrganizationStore store, CancellationToken cancel)
    {
        var result = await store.FindPublishedPost(id, cancel);
        return result is null ? Results.NotFound() : Results.Ok(result);
    }

    private static async Task<IResult> Owned(HttpContext ctx, OrganizationStore store, CancellationToken cancel) =>
        Results.Ok(new { items = await store.Owned(Account(ctx).AccountId, cancel) });

    private static async Task<IResult> Apply(HttpContext ctx, OrganizationApplication body, OrganizationStore store, CancellationToken cancel)
    {
        var kind = body.Kind?.Trim();
        var name = body.Name?.Trim();
        var description = body.Description?.Trim();
        if (kind is not ("company" or "team")) return Invalid("kind", "Choose company or team.");
        if (!ValidText(name, 140)) return Invalid("name", "Provide a name of 1 to 140 characters.");
        if (TooLong(description, 2000)) return Invalid("description", "Use at most 2000 characters.");
        var organization = await store.Apply(Account(ctx).AccountId, kind, name!, description, cancel);
        return Results.Json(organization, statusCode: 201);
    }

    private static async Task<IResult> UpdateDescription(HttpContext ctx, Guid id, DescriptionUpdate body,
        OrganizationStore store, CancellationToken cancel)
    {
        var description = body.Description?.Trim();
        if (TooLong(description, 2000)) return Invalid("description", "Use at most 2000 characters.");
        var organization = await store.UpdateDescription(Account(ctx).AccountId, id, description, cancel);
        return organization is null ? Results.NotFound() : Results.Ok(organization);
    }

    private static async Task<IResult> Queue(HttpContext ctx, OrganizationStore store, OrganizationCursor codec,
        CancellationToken cancel, string status = "pending", int limit = 20, string? cursor = null)
    {
        if (status is not ("pending" or "approved" or "rejected")) return Invalid("status", "Choose pending, approved or rejected.");
        if (!ValidLimit(limit)) return LimitError();
        var accountId = Account(ctx).AccountId;
        const string route = "admin-organization-queue";
        var position = cursor is null ? null : codec.Read<TimePosition>(accountId, route, status, cursor);
        if (cursor is not null && position is null) return CursorError();
        var items = await store.Queue(status, position, limit + 1, cancel);
        return Results.Ok(codec.Page(items, limit, accountId, route, status, o => new TimePosition(o.CreatedAt, o.Id)));
    }

    private static async Task<IResult> AdminPublications(HttpContext ctx, OrganizationStore store, OrganizationCursor codec,
        CancellationToken cancel, int limit = 20, string? cursor = null)
    {
        if (!ValidLimit(limit)) return LimitError();
        var accountId = Account(ctx).AccountId;
        const string route = "admin-publications";
        const string filter = "all";
        var position = cursor is null ? null : codec.Read<TimePosition>(accountId, route, filter, cursor);
        if (cursor is not null && position is null) return CursorError();
        var items = await store.AdminPublications(position, limit + 1, cancel);
        return Results.Ok(codec.Page(items, limit, accountId, route, filter, p => new TimePosition(p.PublishedAt, p.Id)));
    }

    private static async Task<IResult> HidePublication(HttpContext ctx, Guid id, VisibilityUpdate body,
        OrganizationStore store, CancellationToken cancel)
    {
        if (body.Visibility?.Trim() != "hidden") return Invalid("visibility", "Choose hidden.");
        var hidden = await store.HidePublication(Account(ctx).AccountId, id, cancel);
        return hidden ? Results.NoContent() : Results.NotFound();
    }

    private static async Task<IResult> Decide(HttpContext ctx, Guid id, OrganizationDecision body,
        OrganizationStore store, CancellationToken cancel)
    {
        var status = body.Status?.Trim();
        if (status is not ("approved" or "rejected")) return Invalid("status", "Choose approved or rejected.");
        var reason = body.Reason.ValueKind == JsonValueKind.String ? body.Reason.GetString()?.Trim() : null;
        if (status == "rejected" && !ValidText(reason, 500)) return Invalid("reason", "Provide a rejection reason of 1 to 500 characters.");
        if (status == "approved" && body.Reason.ValueKind != JsonValueKind.Undefined) return Invalid("reason", "Omit the reason when approving.");
        var organization = await store.Decide(Account(ctx).AccountId, id, status, reason, cancel);
        if (organization is null) return Results.NotFound();
        return organization.Status == status && organization.RejectionReason == reason ? Results.Ok(organization) : Results.Conflict();
    }

    private static CurrentAccount Account(HttpContext context) => (CurrentAccount)context.Items[AccountKey]!;
    private static bool ValidLimit(int limit) => limit is >= 1 and <= 50;
    private static bool ValidText(string? value, int max) => !string.IsNullOrWhiteSpace(value) && !TooLong(value, max);
    private static bool TooLong(string? value, int max) => value is not null && (value.Contains('\0') || value.EnumerateRunes().Count() > max);
    private static IResult Invalid(string field, string message) => Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
    private static IResult LimitError() => Invalid("limit", "Use a page size between 1 and 50.");
    private static IResult CursorError() => Invalid("cursor", "Use the cursor returned for this account, route and filter.");
}
