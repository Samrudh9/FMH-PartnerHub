# Workspace Invitation API

Status: **IMPLEMENTED** (verified by `backend/tests/invitations.test.ts`). All routes require Bearer authentication.

## Security model
- Invitations are addressed to a registered user email (stored lowercased). If the email belongs to an existing user, `invitedUserId` is also set.
- On creation the server generates 32 random bytes (`base64url`) and stores only its SHA-256 hash in `WorkspaceInvitation.tokenHash`. The raw token is returned **once** in the creation response and is never stored or returned by list endpoints.
- **No outbound email is sent** (no email provider integration exists). The inviter is responsible for delivering the token out-of-band.
- Acceptance requires the authenticated caller's email/user id to match the invitation, the correct token, `status = PENDING`, `expiresAt > now`, and the workspace to be `ACTIVE`. These checks are applied atomically via a conditional `updateMany` inside a transaction before creating the membership; concurrent duplicate acceptance yields exactly one success and one `409`, and duplicate membership is prevented by the unique `(workspaceId, userId)` constraint.
- Membership granted is exactly the invitation's `role`; no organisation permissions are granted.

## Endpoints

### `POST /api/v1/workspaces/:workspaceId/invitations` — Workspace owner/admin
Body (`.strict()`): `{ email, role?: "ADMIN" | "MEMBER" | "VIEWER", expiresInDays?: 1..30 }` (defaults `MEMBER`, `7`).
- Archived workspace: `409 WORKSPACE_ARCHIVED`.
- Existing member: `409 ALREADY_MEMBER`.
- Existing unexpired pending invitation for the same workspace/email: `409 INVITATION_EXISTS` (stale pending rows are lazily marked `EXPIRED`).
- Success `201`: `{ invitation: Invitation DTO, invitationToken: string }`.
- Records `INVITATION_CREATED` workspace activity/audit and creates an in-app `INVITATION_RECEIVED` notification for a registered recipient.

### `GET /api/v1/invitations` — Authenticated
Query: `page`, `limit`, `workspaceId`, `status` (`PENDING|ACCEPTED|REJECTED|REVOKED|EXPIRED`).
- Lists invitations where caller is the invited email/user, the creator, or an owner/admin of the workspace. Never returns token hash.
- Success `200`: `{ items: [Invitation DTO], pagination }`.

### `POST /api/v1/invitations/:invitationId/accept` — Intended recipient
Body (`.strict()`): `{ token: string }` (20–200 chars).
- Errors: `403 INVITATION_RECIPIENT_MISMATCH`, `403 INVALID_INVITATION_TOKEN`, `409 INVITATION_EXPIRED` (marks `EXPIRED`), `409 INVITATION_NOT_PENDING`, `409 WORKSPACE_ARCHIVED`, `409 ALREADY_MEMBER`.
- Success `200`: `{ invitation: Invitation DTO, membership: Workspace Member DTO }`.
- Records `INVITATION_ACCEPTED` activity/audit and notifies the inviter (when different from recipient).

### `POST /api/v1/invitations/:invitationId/reject` — Intended recipient
No body. Expired/pending checks as above; sets `status: REJECTED`, `rejectedAt`. Success `200`: Invitation DTO. Wrong recipient `403`; non-visible invitation `404`.

### `POST /api/v1/invitations/:invitationId/revoke` — Inviter or workspace owner/admin
No body. Sets `status: REVOKED`, `revokedAt`. Non-member/non-creator caller receives `404`; member without admin role receives `403`. Expired invitation returns `409 INVITATION_EXPIRED`; non-pending `409 INVITATION_NOT_PENDING`. Success `200`: Invitation DTO.

## DTO
Invitation DTO: `{ id, workspaceId, invitedEmail, invitedUserId|null, role, status, expiresAt, createdByUserId, acceptedAt|null, rejectedAt|null, revokedAt|null, createdAt, updatedAt }`.

## Assumptions / unresolved policy
- Only registered users can be recipients; an invitation for an unregistered email can be created (`invitedUserId = null`) but cannot be accepted until a user registers with that exact email.
- Role `OWNER` cannot be granted via invitation; ownership requires explicit member role change by an owner.
- What happens to workspace membership when a user leaves an organisation is not automated.

## Evidence
- `backend/src/modules/invitations/{service,routes}.ts`, `backend/src/modules/workspaces/schemas.ts`, `backend/src/lib/tokens.ts`
- Tests: `backend/tests/invitations.test.ts` (3 tests covering creation/hash/listing, validation of recipient/token/expiry/revoke/reject/single-use, archival and concurrent acceptance)
