# Nadina

Nadina connects university students with IT companies and technical teams. The ASP.NET Core host composes the backend modules into one deployable application. It provides health probes, student onboarding, organization discovery, follows and the feed, organization applications, publishing, and administrator review and moderation.

## Run locally

1. Install a serviced .NET 10 SDK with runtime 10.0.16 or newer and PostgreSQL 18 with `pg_trgm` available. Create an empty `nadina_dev` database with a development-only login and apply the migrations.

   ```powershell
   psql -X -h localhost -U nadina_dev -d nadina_dev -f database/migrate.sql
   ```
2. Provide `ConnectionStrings__Postgres` through the process environment. In PowerShell, for example, enter the connection string without echoing it:

   ```powershell
   $env:ConnectionStrings__Postgres = Read-Host 'PostgreSQL connection string' -MaskInput
   dotnet run --project src/MobileDevSx.Api --urls http://127.0.0.1:5080
   ```

   Use the Npgsql format `Host=127.0.0.1;Port=5432;Database=nadina_dev;Username=YOUR_USER;Password=YOUR_PASSWORD`. Supply production configuration through the runtime secret store and use TLS with certificate verification for remote PostgreSQL.

3. From another shell, verify the host and the database independently:

   ```powershell
   curl.exe -i http://127.0.0.1:5080/health/live
   curl.exe -i http://127.0.0.1:5080/health/ready
   ```

   Both endpoints return `200 Healthy` when the database is reachable. Readiness returns `503 Unhealthy` when the connection is missing, malformed, or unavailable. Liveness stays healthy. The probes run without product tables. Use an operational network or ingress policy to restrict probe access in deployment.

## Product API access

Nadina uses **Auth0 Free** for the pilot identity provider. The Free plan currently includes up to 25,000 monthly active users at $0. Create one Auth0 tenant and one API in that tenant. Set the API Identifier to `https://nadina-api` (this is the JWT audience, not a network endpoint). Set `Authentication__Authority` to the tenant's exact issuer URL, including its trailing slash (for example, `https://YOUR_TENANT.REGION.auth0.com/`). `Authentication__Audience` defaults to `https://nadina-api` in `appsettings.json`; override it only if the Auth0 API Identifier is deliberately changed. Configure the mobile application as a Native app using Authorization Code + PKCE; never put a client secret in the mobile app. Store the actual tenant domain and native client ID in deployment/mobile configuration, not in source control. Until the tenant is created, the issuer and client ID remain environment-specific values and live sign-in cannot be verified.

For browser-based dashboard access, configure `Cors__AllowedOrigins__0` (and additional indexed values if needed) to the exact dashboard origin, for example `http://127.0.0.1:5500` for a local static server. Do not use `*` in production. The API allows Authorization and JSON headers without enabling credentialed cookies.

Pilot access tokens need a valid signature, an unexpired `exp`, the selected provider's `iss`, a stable `sub` and the API's `aud`. Nadina looks up the role by `(iss, sub)` in `identity.accounts`.

After applying the migrations, a database operator provisions each approved pilot account. Use the exact issuer and subject from the identity provider's approved pilot roster. Choose `student`, `publisher` or `admin` according to that roster. For example, use a synthetic student in a local database.

```powershell
psql -X -d nadina_dev -v 'pilot_issuer=https://identity.example.org/' -v 'pilot_subject=pilot-student-01' -v 'pilot_role=student' -f database/provision-pilot-account.sql
```

Repeating the same issuer, subject and role returns the existing account ID. A conflicting role fails without changing the existing account. A student completes their profile through the API after sign-in. [Role rules](docs/ROLES_PERMISSIONS.md)

Deploy replicas with the same ASP.NET Core Data Protection application name and shared, persistent key storage so a cursor issued by one replica can be read by another. [Implemented routes and response formats](docs/API_CONTRACT.md)

## Backend integration tests

Apply the migration to a disposable PostgreSQL database, set `NADINA_TEST_POSTGRES` to its connection string and run from the repository root.

```powershell
dotnet test tests/MobileDevSx.IntegrationTests -c Release
```

The tests create synthetic accounts and data and validate signed tokens against test issuer metadata. Dispose of the test database when finished.

## Module boundaries

| Project | Responsibility |
| --- | --- |
| `MobileDevSx.Api` | ASP.NET Core composition root, configuration, validation and Problem Details |
| `MobileDevSx.Operations` | Health endpoints, connection pool registration and PostgreSQL readiness |
| `MobileDevSx.Organizations` | Organization and identity workflows, with dedicated Follows and Publications endpoints and stores |

The API host leaves schema changes to the separate migration command. The technology stack documents the product module boundaries as implementation expands. [Technology stack](TECH_STACK.md)

## Mobile

The student app lives on the `front` branch. It uses Expo SDK 58, Expo Router, TanStack Query and TypeScript. It needs Node.js 22 (22.13 or newer), runs on an Android phone through Expo Go and supports mock data. [Mobile setup](https://github.com/StarkX-org/Nadina/blob/front/mobile/README.md)

## Review material

- [Technology stack](TECH_STACK.md)
- [MVP scope and user flows](docs/MVP_SCOPE.md)
- [User roles and permissions](docs/ROLES_PERMISSIONS.md)
- [Mobile API contract](docs/API_CONTRACT.md)
- [OpenAPI specification](docs/openapi.yaml)
- [Database ERD and migration notes](docs/DATABASE.md)
