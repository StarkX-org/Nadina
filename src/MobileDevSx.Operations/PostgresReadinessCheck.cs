using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Npgsql;

namespace MobileDevSx.Operations;

internal sealed class PostgresReadinessCheck(IServiceProvider services) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        // Resolve the pool inside the health check so malformed configuration fails readiness.
        var dataSource = services.GetService<NpgsqlDataSource>();
        if (dataSource is null)
        {
            return HealthCheckResult.Unhealthy("PostgreSQL configuration is missing.");
        }

        await using var command = dataSource.CreateCommand("SELECT 1");
        return await command.ExecuteScalarAsync(cancellationToken) is 1
            ? HealthCheckResult.Healthy()
            : HealthCheckResult.Unhealthy("PostgreSQL returned an unexpected probe result.");
    }
}
