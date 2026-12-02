# Nadina technology stack

The backend uses **ASP.NET Core 10 and C# on .NET 10 LTS**, structured as a modular monolith. It includes PostgreSQL connectivity, health probes and the organization workflow. The mobile and database choices come from Marah's technology proposal. The table records version baselines. The mobile lead should confirm the Expo and React Native versions against the mobile repository lockfile.

| Area | Baseline | Rationale |
| --- | --- | --- |
| Mobile | React Native 0.88, Expo SDK 58, TypeScript, Node.js 22.13 or newer in the Node 22 line | One iOS and Android codebase, with SDK-compatible dependencies |
| Mobile libraries | Expo Router and SecureStore, TanStack Query, React Hook Form, Zod and Jest | Navigation, secure token storage, server state, form validation and testing |
| Backend | ASP.NET Core 10 Minimal APIs on a serviced .NET 10 SDK | A single deployable API with explicit module boundaries, health checks and built-in validation |
| Data | PostgreSQL 18 with Npgsql 10.0.4 | Relational constraints for membership and follows, indexed feed queries and pooled connections |
| Contract | JSON over HTTPS, `/api/v1`, OpenAPI 3.1, RFC 9457 Problem Details | Versioned routes, mobile mocks, and consistent error responses |
| Identity | Proposed OpenID Connect authorization code flow with PKCE and JWT access tokens | Supports native mobile sign-in and server-side authorization. Identity provider selection is open. |
| Design | Figma and FigJam | Wireframes, prototypes and flow review |
| Release | Proposed Docker on a managed app platform, managed PostgreSQL, Expo EAS | Repeatable runtime setup and mobile builds. Hosting vendors are open. |

Use the package lockfile and `npx expo install` for mobile dependencies. Install a .NET 10 SDK, PostgreSQL 18, and Git for backend work. Configure the database connection through `ConnectionStrings__Postgres` and follow the [local setup](README.md). Validate backend changes with a Release build and live database health probes. Validate mobile changes with platform builds and Jest as integration begins.

## Architecture

The API host composes Operations and Organizations and owns cross-cutting HTTP behavior. Operations provides the shared PostgreSQL pool and probes. Organizations handles application and review writes and reads the identity, follows and publication schemas to serve organization views. The first implementation also owns student profile onboarding. The product design assigns dedicated boundaries to Identity, Publications and Follows as those features expand. Keep the host deployable as one process and use PostgreSQL transactions for lifecycle changes.

## References

- [Team technology proposal in ClickUp](https://app.clickup.com/t/1500580000002362/1amrm0xru7v)
- [ASP.NET Core 10](https://learn.microsoft.com/en-us/aspnet/core/release-notes/aspnetcore-10.0?view=aspnetcore-10.0) and [PostgreSQL release support](https://www.postgresql.org/support/versioning/)
- [Expo SDK 58](https://expo.dev/changelog/sdk-58) and [Expo SDK compatibility](https://docs.expo.dev/versions/latest/)
