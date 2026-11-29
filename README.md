# Nadina backend foundation

Nadina connects university students with IT companies and technical teams. The ASP.NET Core host and Operations module run as one deployable application. The foundation exposes liveness and PostgreSQL readiness endpoints and configures Problem Details and request validation for the API. Product features depend on scope approval.

## Run locally

1. Install a serviced .NET 10 SDK and PostgreSQL 18. Create an empty `mobile_dev_sx` database and a local login that can connect to it. Use development-only credentials.
2. Provide `ConnectionStrings__Postgres` through the process environment. In PowerShell, for example, enter the connection string without echoing it:

   ```powershell
   $env:ConnectionStrings__Postgres = Read-Host 'PostgreSQL connection string' -MaskInput
   dotnet run --project src/MobileDevSx.Api --urls http://127.0.0.1:5080
   ```

   Use the Npgsql format `Host=127.0.0.1;Port=5432;Database=mobile_dev_sx;Username=YOUR_USER;Password=YOUR_PASSWORD`. Supply production configuration through the runtime secret store and use TLS with certificate verification for remote PostgreSQL.

3. From another shell, verify the host and the database independently:

   ```powershell
   curl.exe -i http://127.0.0.1:5080/health/live
   curl.exe -i http://127.0.0.1:5080/health/ready
   ```

   Both endpoints return `200 Healthy` when the database is reachable. Readiness returns `503 Unhealthy` when the connection is missing, malformed, or unavailable. Liveness stays healthy. The probes run without product tables. Use an operational network or ingress policy to restrict probe access in deployment.

## Module boundaries

| Project | Responsibility |
| --- | --- |
| `MobileDevSx.Api` | ASP.NET Core composition root, configuration, validation and Problem Details |
| `MobileDevSx.Operations` | Health endpoints, connection pool registration and PostgreSQL readiness |

The proposed product modules own their endpoints, application rules, and database writes. Their boundaries are documented in the [technology stack](TECH_STACK.md). Register validation from each assembly that contains its own Minimal API request models. The host does not run SQL schema changes at startup.

## Review material

- [Technology stack](TECH_STACK.md)
- [MVP scope and user flows](docs/MVP_SCOPE.md)
- [User roles and permissions](docs/ROLES_PERMISSIONS.md)
- [Mobile API contract](docs/API_CONTRACT.md)
- [OpenAPI specification](docs/openapi.yaml)
- [Database ERD and migration notes](docs/DATABASE.md)
