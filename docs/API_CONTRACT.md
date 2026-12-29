# Mobile API contract v1

The backend implements current-account and profile endpoints, the organization application and admin review workflow, and student reads for the organization directory, organization details, organization posts and individual visible posts. Admin publication listing and hiding a publication are implemented. Follow and unfollow, the feed, and publishing remain planned. Import the OpenAPI 3.1 specification to review operations or build mobile mocks. [OpenAPI specification](openapi.yaml)

The [permission matrix](ROLES_PERMISSIONS.md) also defines targeted post viewing for administrators during moderation. The admin preview endpoint still needs a route and response contract.

The mobile HTTP client uses the implemented account, student profile, directory, organization details and organization posts routes. Its follow, unfollow and feed methods match the planned routes. The mobile app supports mock data while those routes and live sign-in are pending. [Mobile API client](../mobile/src/api/nadinaApi.ts)

## Shared rules

- Use HTTPS and JSON at `/api/v1`. The client uses OpenID Connect authorization code with PKCE and sends `Authorization: Bearer <access-token>` on every product request. The identity provider handles token issuance and refresh. Validate tokens against the configured issuer and API audience, then apply server-side application roles and ownership. Mobile stores refresh credentials in secure storage and retries an expired access token once after refreshing.
- IDs are UUID strings. Timestamps use RFC 3339 UTC. Use camelCase JSON. Lists return `{ "items": [], "nextCursor": null }` for an empty result. `limit` is an optional integer from 1 to 50, default 20. `cursor` is opaque and bound to the route, principal and filters. `nextCursor` is null at the end. Feed and post lists sort by `publishedAt DESC, id DESC`. Directory sorts by `name ASC, id ASC`. Admin queue sorts by `createdAt ASC, id ASC`. Do not infer totals from a page.
- Signed-in callers must have a provisioned account for their validated issuer and subject. Except for `/me` and `/me/student-profile`, student routes require a saved profile. Return `403` when no matching account exists, a role is insufficient, or student onboarding is incomplete. Use `404` for missing or invisible resources, including a publisher requesting a resource it does not own. Hidden publications and non-approved organizations do not appear in student reads.

## Routes

Every route is relative to `/api/v1`. `GET` routes have no JSON request body. Fields marked optional can be omitted. Required strings are trimmed and cannot be blank. Lengths are inclusive.

| Method and path | Access | Input | Success |
| --- | --- | --- | --- |
| `GET /me` | Provisioned account | — | `200 Me` with `accountId`, `role` (`student`, `publisher`, `admin`) and `studentProfile` or null |
| `PUT /me/student-profile` | Student | `displayName` (1–100), `university` (1–150) | `200 StudentProfile`, same fields |
| `GET /organizations` | Onboarded student | `q` (optional case-insensitive name substring, 1–100), `kind` (`company` or `team`, optional), pagination | `200 Page<Organization>` |
| `GET /organizations/{id}` | Onboarded student | Organization ID | `200 Organization`, approved only |
| `GET /organizations/{id}/posts` | Onboarded student | Organization ID, pagination | `200 Page<Publication>`, visible items from an approved organization |
| `PUT /me/follows/{organizationId}` | Onboarded student | Approved organization ID, no body | `204`, including an existing follow |
| `DELETE /me/follows/{organizationId}` | Onboarded student | Organization ID, no body | `204`, including an absent follow |
| `GET /me/feed` | Onboarded student | Pagination | `200 Page<Publication>`, visible items from followed, approved organizations |
| `GET /posts/{id}` | Onboarded student | Publication ID | `200 Publication`, visible only |
| `GET /me/organizations` | Publisher | — | `200 { "items": [...] }` with owned `ManagedOrganization` entries across all review states |
| `POST /organizations` | Publisher | `kind`, `name` (1–140), `description` (optional, up to 2,000) | `201 ManagedOrganization`, status `pending` |
| `PATCH /organizations/{id}` | Approved owner | `description` required, nullable, up to 2,000 | `200 ManagedOrganization` |
| `POST /organizations/{id}/posts` | Approved owner | `category`, `title` (1–160), `body` (1–5,000), optional HTTPS `externalUrl` (up to 2,048) and required `Idempotency-Key` UUID header | `201 Publication`; repeat of the same request returns `200` with the current record, even if it is now hidden |
| `GET /admin/organizations` | Admin | `status` optional, default `pending`, plus pagination | `200 Page<ManagedOrganization>` |
| `GET /admin/publications` | Admin | Pagination | `200 Page<AdminPublication>` ordered by `publishedAt DESC, id DESC`, includes published and hidden posts |
| `PUT /admin/posts/{id}/visibility` | Admin | Visibility `hidden` only | `204`, including an already-hidden item; `404` if missing |
| `PUT /admin/organizations/{id}/decision` | Admin | `status` (`approved` or `rejected`), `reason` required for rejection (1–500), omitted on approval | `200 ManagedOrganization`; an identical repeat returns the recorded result |
| `PUT /admin/posts/{id}/visibility` | Admin | `{ "visibility": "hidden" }` | `204`, including an already-hidden item |

`Organization` includes `id`, `kind`, `name`, nullable `description` and `isFollowed` for the current student. `ManagedOrganization` includes `id`, `kind`, `name`, nullable `description`, `status`, `createdAt`, nullable `reviewedAt` and nullable `rejectionReason`. `Publication` includes `id`, `organizationId`, `category`, `title`, `body`, nullable `externalUrl`, `visibility` (`published` or `hidden`) and `publishedAt`. `AdminPublication` adds `organizationName` for the admin listing. Categories are `post`, `announcement`, `course`, `training`, and `event`.

## JSON examples

`PUT /api/v1/me/student-profile` sends and returns the profile:

```json
{"displayName":"Sam Lee","university":"Example University"}
```

`POST /api/v1/organizations` sends an application:

```json
{"kind":"team","name":"University Computing Society","description":"Student technical team"}
```

`201 Created` returns its review state:

```json
{"id":"8a2ed584-eae6-4b7e-81ca-d43ca365c764","kind":"team","name":"University Computing Society","description":"Student technical team","status":"pending","createdAt":"2026-11-25T12:00:00Z","reviewedAt":null,"rejectionReason":null}
```

`POST /api/v1/organizations/{id}/posts` with a fresh `Idempotency-Key` sends:

```json
{"category":"training","title":"Intro to C#","body":"A beginner workshop on campus.","externalUrl":"https://example.org/workshops/csharp"}
```

`GET /api/v1/me/feed` returns a page using the same publication shape as the create response:

```json
{"items":[{"id":"071272aa-9600-49d1-b4d3-f108909ff110","organizationId":"8a2ed584-eae6-4b7e-81ca-d43ca365c764","category":"training","title":"Intro to C#","body":"A beginner workshop on campus.","externalUrl":"https://example.org/workshops/csharp","visibility":"published","publishedAt":"2026-11-25T13:00:00Z"}],"nextCursor":null}
```

`PUT /api/v1/admin/organizations/{id}/decision` accepts `{ "status": "rejected", "reason": "Please provide a public team profile." }` and returns the updated `ManagedOrganization` with the reason and decision timestamp.

## Errors and retries

Use `application/problem+json` with `type`, `title`, `status`, `traceId` and field-level `errors` where applicable. The HTTP status is authoritative. Use `400` for malformed input or invalid cursors, `401` for missing or invalid access tokens, `403` for role or policy denials, `404` for missing or invisible records, `409` for illegal state transitions or reuse of an idempotency key with different normalized input, `415` for an unsupported request content type, `429` for rate limits with `Retry-After`, `500` for unexpected failures, and `503` when database access is unconfigured. Avoid returning stack traces or credentials. The client may retry network failures for `GET`, `PUT`, and `DELETE`. For a publish retry, preserve the original key and request body.

```json
{"type":"about:blank","title":"One or more validation errors occurred.","status":400,"traceId":"01JERR5MQ7K1WVCQMADE0B5DKZ","errors":{"title":["Title is required."]}}
```

## Mobile and Backend sign-off

- Confirm role handling, field names, errors and pagination with the mobile client. Confirm the publish retry behavior when that route is available.
- Agree on the provider, test issuer, API audience and native redirect URI. Verify sign-in and token refresh on a real device, then verify `GET /me`, a student read and a permission denial against the preview API.
- Record the preview URL and the Mobile and Backend agreement. Store credentials outside the repository.
