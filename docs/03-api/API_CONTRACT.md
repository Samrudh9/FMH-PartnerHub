# API Contract

## Status
**IMPLEMENTED** conventions below are enforced by `backend/src/lib/response.ts`, `backend/src/middleware/error-handler.ts`, `backend/src/lib/validate.ts` and the module routers mounted in `backend/src/app.ts`.

## Base path
All product endpoints are mounted under `/api/v1`. Health probes are `/health/live` and `/health/ready`.

## Response envelope
Success:
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```
`204` responses have no body.

Error:
```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [{ "field": "name", "message": "Required" }]
}
```
`details` is present only for validation errors.

## HTTP semantics (implemented)
- `200` successful read/update/action.
- `201` resource created.
- `204` successful operation with no response body (deletes, logout).
- `401 UNAUTHENTICATED` / `INVALID_TOKEN` / `INVALID_CREDENTIALS` / `INVALID_REFRESH_TOKEN`.
- `403 FORBIDDEN` for authenticated callers lacking a permission on a resource they can already see (or explicit invitation token/recipient mismatch codes).
- `404 NOT_FOUND` for missing resources and for scoped resources the caller cannot access (organisation/partnership/workspace access is concealed as 404).
- `409` state/uniqueness conflicts with specific codes (`EMAIL_IN_USE`, `ALREADY_MEMBER`, `INVITATION_EXISTS`, `INVITATION_NOT_PENDING`, `INVITATION_EXPIRED`, `WORKSPACE_ARCHIVED`, `WORKSPACE_EXISTS`, `CANVAS_EXISTS`, `STAGE_UNCHANGED`, `LAST_OWNER`, `PARTNER_REQUIRED`, `SAME_ORGANISATION`).
- `422 VALIDATION_ERROR` for strict Zod validation failures on body, query or params; details list `{ field, message }`.
- `429 RATE_LIMITED` for authentication endpoints.
- `500 INTERNAL_ERROR` with a generic message; details are logged server-side only.

## Authentication and scoping
- All product routes except `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh` and health probes require `Authorization: Bearer <accessToken>`.
- `requireAuth` verifies the JWT and confirms the backing refresh session is active in the database on every request.
- Organisation membership is read from `OrganisationMember`; non-members get `404` on organisation resources.
- Partnership access requires membership in the owner or partner organisation. Mutations require an `OWNER`/`ADMIN` role in a participating organisation.
- Workspace access requires a row in `WorkspaceMember`; organisation roles do not grant workspace access.
- Workspace roles: `OWNER`, `ADMIN`, `MEMBER` can edit workspace content; `VIEWER` is read-only. Workspace owners/admins manage settings, members and invitations. Owners cannot demote/remove the last owner.

## Validation
- Write DTOs use Zod `.strict()` so unknown body fields are rejected.
- UUID path params are validated (`422` on malformed UUID).
- Query schemas strip unknown keys and coerce pagination integers.
- JSON body limit is `100kb`.

## Pagination
Offset pagination `?page=1&limit=20`, `limit` bounded `1..100`. List responses return:
```json
{ "items": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }
```

## Contract rules
- Nullable vs optional is explicit in each module doc.
- Never return password hashes, token hashes, raw secrets or raw ORM records. Invitation creation returns the raw invitation token once; it is not stored or returned by list/get endpoints.
- Dates are ISO 8601 UTC strings. Enum values are upper snake case.
- No OpenAPI specification has been generated yet.
