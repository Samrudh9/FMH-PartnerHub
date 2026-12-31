# Workspace, Membership and Collaboration API

Status: **IMPLEMENTED** (verified by `backend/tests/workspaces.test.ts`, `backend/tests/collaboration.test.ts`). All routes require Bearer authentication.

Workspace membership is independent of organisation membership. Access is resolved solely from `WorkspaceMember`; non-members receive `404`. Archived workspaces are read-only for content/settings (`409 WORKSPACE_ARCHIVED`) but can be reactivated by an owner/admin via `PATCH` with `status: "ACTIVE"`.

## Workspace endpoints

### `POST /api/v1/partnerships/:partnershipId/workspace` — Partnership participant
Body (`.strict()`): `{ name, description? }` (`name` 1–150, `description` max 4000).
- Requires partnership access; partnership must have a partner organisation (`409 PARTNER_REQUIRED`). Only one workspace per partnership (`409 WORKSPACE_EXISTS`).
- Creates workspace with caller as `OWNER` workspace member in a transaction; records `WORKSPACE_CREATED` activity/audit.
- Success `201`: Workspace DTO + `role: "OWNER"`.

### `GET /api/v1/workspaces` — Authenticated
Query: `page`, `limit`. Lists workspaces where caller is a member (newest membership first), each Workspace DTO + `role`.

### `GET /api/v1/workspaces/:workspaceId` — Workspace member
Success `200`: Workspace DTO + `role`.

### `PATCH /api/v1/workspaces/:workspaceId` — Workspace owner/admin
Body (`.strict()`, at least one): `name`, `description` (nullable), `status` (`ACTIVE|ARCHIVED`).
- Records `WORKSPACE_UPDATED` / `WORKSPACE_ARCHIVED` activity and audit.
- Success `200`: Workspace DTO + caller's role.

### `GET /api/v1/workspaces/:workspaceId/activity` — Workspace member
Query: `page`, `limit`. Returns newest-first activity entries `{ id, actorUserId|null, action, entityType, entityId|null, metadata|null, createdAt }`.

### `GET /api/v1/workspaces/:workspaceId/members` — Workspace member
Query: `page`, `limit`. Returns `{ items: [{ id, userId, name, email, role, joinedAt }], pagination }`.

### `PATCH /api/v1/workspaces/:workspaceId/members/:userId` — Workspace owner/admin
Body (`.strict()`): `{ role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER" }`.
- Only owners may manage owners/admins or grant `OWNER`; admins may manage members/viewers.
- Cannot demote the last owner (`409 LAST_OWNER`).
- Success `200`: Member DTO.

### `DELETE /api/v1/workspaces/:workspaceId/members/:userId` — Workspace owner/admin or self
- Owners cannot be removed; admins cannot remove owners/other admins.
- Any member may remove themselves (leave).
- Success `204`.

## Documents (external URL references)

### `GET /api/v1/workspaces/:workspaceId/documents` — Workspace member
Pagination. Returns Document DTO list.

### `POST /api/v1/workspaces/:workspaceId/documents` — Workspace editor (`OWNER|ADMIN|MEMBER`)
Body (`.strict()`): `{ title, url, description? }`; `url` must be `http` or `https` (max 1000), title 1–200, description max 2000.
- Success `201`: `{ id, workspaceId, title, url, description|null, createdByUserId, createdAt, updatedAt }`.
- Records `DOCUMENT_CREATED` activity/audit. Viewers receive `403`.

### `PATCH /api/v1/documents/:documentId` — Workspace editor
Body (`.strict()`, at least one): `title`, `url`, `description` (nullable). Success `200`: Document DTO.

### `DELETE /api/v1/documents/:documentId` — Workspace editor
Success `204`. Records `DOCUMENT_DELETED`.

## Decisions

### `GET /api/v1/workspaces/:workspaceId/decisions` — Workspace member
Pagination. Returns Decision DTO list.

### `POST /api/v1/workspaces/:workspaceId/decisions` — Workspace editor
Body (`.strict()`): `{ title, description? }`; starts in `PROPOSED`. Success `201`: Decision DTO.

### `PATCH /api/v1/decisions/:decisionId` — Workspace editor
Body (`.strict()`, at least one): `title`, `description` (nullable), `status` (`PROPOSED|APPROVED|REJECTED`).
- A non-`PROPOSED` status records `decidedByUserId` and `decidedAt`; returning to `PROPOSED` clears them.
- Success `200`: Decision DTO.

## DTOs and enums
- Workspace DTO: `{ id, partnershipId, name, description|null, status, createdByUserId, createdAt, updatedAt }` (+ `role` in scoped responses).
- Decision DTO: `{ id, workspaceId, title, description|null, status, createdByUserId, decidedByUserId|null, decidedAt|null, createdAt, updatedAt }`.
- Workspace roles: `OWNER`, `ADMIN`, `MEMBER`, `VIEWER`; status: `ACTIVE`, `ARCHIVED`.

## Evidence
- `backend/src/modules/workspaces/`, `backend/src/modules/collaboration/`
- Tests: `backend/tests/workspaces.test.ts` (3 tests), `backend/tests/collaboration.test.ts` (2 tests)
