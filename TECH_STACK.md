# Nadina technology stack

The backend uses **ASP.NET Core 10 and C# on .NET 10 LTS**, structured as a modular monolith. It includes PostgreSQL connectivity, health probes, organization workflows, following, publishing and moderation. The mobile dependency versions below come from the frontend branch lockfile. [Mobile lockfile](https://github.com/StarkX-org/Nadina/blob/front/mobile/package-lock.json)

| Area | Baseline | Rationale |
| --- | --- | --- |
| Mobile | React Native 0.88.1, Expo 58.1.0, React 19.3.0, TypeScript 6.0.3, Node.js 22.13 or newer in the Node 22 line | One iOS and Android codebase, with SDK-compatible dependencies |
| Mobile libraries | Expo Router and SecureStore, TanStack Query, React Hook Form, Zod and Jest | Navigation, secure token storage, server state, form validation and testing |
| Backend | ASP.NET Core 10 Minimal APIs on a serviced .NET 10 SDK | A single deployable API with explicit module boundaries, health checks and built-in validation |
| Data | PostgreSQL 18 with Npgsql 10.0.4 | Relational constraints for membership and follows, indexed feed queries and pooled connections |
| Contract | JSON over HTTPS, `/api/v1`, OpenAPI 3.1, RFC 9457 Problem Details | Versioned routes, mobile mocks, and consistent error responses |
| Identity | OpenID Connect authorization code flow with PKCE and JWT access tokens | The backend validates JWTs from a configurable authority and API audience. The team still needs to select the provider and confirm the mobile sign-in flow. |
| Design | Figma and FigJam | Wireframes, prototypes and flow review |
| Release | Proposed Docker on a managed app platform, managed PostgreSQL, Expo EAS | Repeatable runtime setup and mobile builds. Hosting vendors are open. |

Use the package lockfile and `npx expo install` for mobile dependencies. Install a .NET 10 SDK, PostgreSQL 18, and Git for backend work. Configure the database connection through `ConnectionStrings__Postgres`. Validate backend changes with a Release build, database health probes and PostgreSQL integration tests. Validate mobile changes with type-checking, lint, Jest and device builds. [Local setup](README.md) · [Mobile setup](https://github.com/StarkX-org/Nadina/blob/front/mobile/README.md)

## Architecture

The API host composes Operations and Organizations and owns cross-cutting HTTP behavior. Operations provides the shared PostgreSQL pool and probes. The product project has dedicated organization, follows and publication stores. Organizations owns application and review writes, Follows owns follow relationships and the feed read, and Publications owns publishing and post moderation. Routes share the account and role checks, and data changes use PostgreSQL transaction boundaries. The host deploys as one process.

## References

- [Team technology proposal in ClickUp](https://app.clickup.com/t/1500580000002362/1amrm0xru7v)
- [ASP.NET Core 10](https://learn.microsoft.com/en-us/aspnet/core/release-notes/aspnetcore-10.0?view=aspnetcore-10.0) and [PostgreSQL release support](https://www.postgresql.org/support/versioning/)
- [Expo SDK 58](https://expo.dev/changelog/sdk-58) and [Expo SDK compatibility](https://docs.expo.dev/versions/latest/)
