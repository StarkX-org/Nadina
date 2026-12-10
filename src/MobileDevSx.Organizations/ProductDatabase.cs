using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using NpgsqlTypes;

namespace MobileDevSx.Organizations;

internal sealed class ProductDatabase(IServiceProvider services)
{
    public bool IsConfigured => services.GetService<NpgsqlDataSource>() is not null;

    public async Task<T?> One<T>(string sql, Func<NpgsqlDataReader, T> map, CancellationToken cancel,
        params NpgsqlParameter[] parameters) where T : class
    {
        await using var cmd = Command(sql, parameters);
        await using var reader = await cmd.ExecuteReaderAsync(cancel);
        return await reader.ReadAsync(cancel) ? map(reader) : null;
    }

    public async Task<List<T>> Many<T>(string sql, Func<NpgsqlDataReader, T> map, CancellationToken cancel,
        params NpgsqlParameter[] parameters)
    {
        await using var cmd = Command(sql, parameters);
        await using var reader = await cmd.ExecuteReaderAsync(cancel);
        var rows = new List<T>();
        while (await reader.ReadAsync(cancel)) { rows.Add(map(reader)); }
        return rows;
    }

    public NpgsqlCommand Command(string sql, params NpgsqlParameter[] parameters)
    {
        var cmd = services.GetRequiredService<NpgsqlDataSource>().CreateCommand(sql);
        cmd.Parameters.AddRange(parameters);
        return cmd;
    }

    public static NpgsqlParameter Arg(NpgsqlDbType type, object? value) => new() { NpgsqlDbType = type, Value = value ?? DBNull.Value };
    public static string? OptionalString(NpgsqlDataReader reader, int ordinal) =>
        reader.IsDBNull(ordinal) ? null : reader.GetString(ordinal);
}
