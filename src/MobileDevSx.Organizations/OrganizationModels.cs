using System.Text.Json;
using System.Text.Json.Serialization;

namespace MobileDevSx.Organizations;

internal sealed record StudentProfile(string DisplayName, string University);
internal sealed record CurrentAccount(Guid AccountId, string Role, StudentProfile? StudentProfile);
internal sealed record Organization(Guid Id, string Kind, string Name, string? Description, bool IsFollowed);
internal sealed record ManagedOrganization(Guid Id, string Kind, string Name, string? Description, string Status,
    DateTime CreatedAt, DateTime? ReviewedAt, string? RejectionReason);
internal sealed record Publication(Guid Id, Guid OrganizationId, string Category, string Title, string Body,
    string? ExternalUrl, string Visibility, DateTime PublishedAt);
internal sealed record AdminPublication(Guid Id, Guid OrganizationId, string OrganizationName, string Category,
    string Title, string Body, string? ExternalUrl, string Visibility, DateTime PublishedAt);
internal sealed record Page<T>(IReadOnlyList<T> Items, string? NextCursor);
internal sealed record OrganizationApplication(string? Kind, string? Name, string? Description);
internal sealed record OrganizationDecision(string? Status, JsonElement Reason);
internal sealed record DescriptionUpdate([property: JsonRequired] string? Description);
internal sealed record NewPublication(string? Category, string? Title, string? Body, string? ExternalUrl);
internal sealed record PublicationVisibility(string? Visibility);
