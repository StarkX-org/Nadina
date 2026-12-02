using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;

namespace MobileDevSx.Organizations;

internal sealed class OrganizationCursor(IDataProtectionProvider protection)
{
    public T? Read<T>(Guid accountId, string route, string filter, string cursor) where T : class
    {
        try
        {
            return JsonSerializer.Deserialize<T>(Protector(accountId, route, filter).Unprotect(cursor));
        }
        catch (Exception exception) when (exception is CryptographicException or JsonException or FormatException)
        {
            return null;
        }
    }

    public Page<T> Page<T, TPosition>(List<T> items, int limit, Guid accountId, string route, string filter,
        Func<T, TPosition> position)
    {
        if (items.Count <= limit)
        {
            return new(items, null);
        }

        items.RemoveAt(limit);
        var cursor = Protector(accountId, route, filter).Protect(JsonSerializer.Serialize(position(items[^1])));
        return new(items, cursor);
    }

    private IDataProtector Protector(Guid accountId, string route, string filter) =>
        protection.CreateProtector("Nadina.Organizations.Cursor", "1", accountId.ToString("N"), route, $"filter:{filter}");
}

internal sealed record NamePosition(string Name, Guid Id);
internal sealed record TimePosition(DateTime Time, Guid Id);
