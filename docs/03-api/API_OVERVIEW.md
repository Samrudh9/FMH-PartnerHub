# API Overview

## Base path
**IMPLEMENTED:** `/api/v1` in `backend/src/app.ts`. Health endpoints are `/health/live` and `/health/ready`.

## Implemented resource groups
- `/api/v1/auth` — register, login, refresh, logout (`AUTH_API.md`)
- `/api/v1/users` — current user profile (`AUTH_API.md`)
- `/api/v1/organisations` — profiles, directory search, member management (`ORGANISATION_API.md`)
- `/api/v1/partnerships` — pipeline, stage transitions, stage history (`PARTNERSHIP_API.md`)
- `/api/v1/outreach`, `/api/v1/follow-ups` — activities and follow-ups (`OUTREACH_API.md`)
- `/api/v1/partnerships/:partnershipId/value-canvas`, `/api/v1/value-canvases` — Mutual Value Canvas (`VALUE_CANVAS_API.md`)
- `/api/v1/partnerships/:partnershipId/workspace`, `/api/v1/workspaces`, `/api/v1/milestones`, `/api/v1/tasks`, `/api/v1/documents`, `/api/v1/decisions` — Joint Partnership Workspace, milestones, collaboration (`WORKSPACE_API.md`, `MILESTONE_API.md`)
- `/api/v1/workspaces/:workspaceId/invitations`, `/api/v1/invitations` — invitation lifecycle (`INVITATION_API.md`)
- `/api/v1/notifications` — in-app notifications (`NOTIFICATIONS_API.md`)
- `/api/v1/analytics` — scoped metrics (`ANALYTICS_API.md`)

## Conventions
- JSON request/response; JSON body limit 100kb.
- Success envelope `{ success: true, message, data }`; error envelope `{ success: false, code, message, details? }`.
- Strict Zod validation for body/query/params; `422 VALIDATION_ERROR` with `{ field, message }` details.
- Explicit DTOs; raw ORM records and password hashes/token hashes are never returned.
- ISO 8601 UTC timestamps.
- Offset pagination `?page=&limit=` with bounded limit (max 100).
- Scoped resources return `404` to callers without access; permission failures on visible resources return `403`.
- Helmet security headers, restrictive CORS allowlist (`CORS_ORIGIN`), request ID header (`x-request-id`), structured logging with secret redaction.

## Not implemented
- Password reset, email verification, MFA.
- Outbound email/SMS delivery. Invitations return the token in the API response; no email is sent.
- File upload/storage (documents are external URL references).
- OpenAPI document generation and the frontend.
