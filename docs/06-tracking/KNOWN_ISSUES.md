# Known Issues and Open Questions

Last repository audit: 2026-12-31 after full backend domain implementation.

## Technical issues
- **[DEP-001] Prisma CLI toolchain audit advisories** — Severity: high (dev/build tooling). `npm audit --omit=dev` reports `effect` and `mysql2` advisories reached through `prisma@7.10.1`; patched Prisma CLI requires Prisma 8 with no matching published `@prisma/client` at review time. Runtime code imports `@prisma/client` and `@prisma/adapter-pg`, not the CLI; no runtime path identified. Revisit when Prisma 8 client is available.
- **[OBS-001] In-memory rate limiter** — per-process store on auth routes; needs a shared store (e.g. Redis) for multi-instance deployment.
- **[OBS-002] Refresh-session/notification cleanup** — expired/revoked refresh sessions and old notifications/invitations are not purged by a scheduled job.
- **[AUTH-001] Password reset, email verification, MFA** — not implemented.
- **[INV-001] No outbound email delivery** — invitation tokens are returned once in the creation response. No email/SMS provider is integrated and no messages are sent.
- **[INV-002] Unregistered recipients** — an invitation can be stored for an unregistered email (`invitedUserId = null`) but cannot be accepted until a user registers with that exact email; there is no automatic account-creation flow.
- **[WS-001] Organisation departure does not affect workspace membership** — workspace access is independent; removing a user from an organisation leaves their workspace memberships intact (by design, policy unresolved).
- **[WS-002] Partnership stage transitions are unrestricted** — any stage transition is allowed by a participating org owner/admin; no lifecycle transition matrix is enforced.
- **[ORG-001] Ownership transfer not implemented** — organisation owner cannot be changed/removed; workspace last owner cannot be demoted/removed.
- **[ORG-002] Directory visibility** — all authenticated users can see public organisation profile fields; opt-in/privacy controls are not implemented.
- **[DOC-001] Documents are external links only** — no upload/storage/scanning; backend does not fetch URLs.
- **[FE-001] Frontend absent** — `frontend/` empty; field mappings are backend-only; no API client/OpenAPI spec.
- **[OPS-001] AuditLog/WorkspaceActivity growth** — append-only tables with no retention/archival policy or admin query API.

## Resolved product assumptions (implemented, confirm with product owner)
- Partnership = owner organisation + optional partner organisation; one workspace per partnership; workspace requires both organisations.
- Workspace roles `OWNER/ADMIN/MEMBER/VIEWER`; editor = owner/admin/member; viewer read-only except assigned task status.
- Invitations target registered email; raw token returned once, stored hashed; acceptance accepts `{ token }`.
- Organisation member management adds existing registered users only; roles `ADMIN/MEMBER`; owner immutable.
- Value canvas editable by any participant; documents are external http/https links; decisions have `PROPOSED/APPROVED/REJECTED`.
- Notifications are in-app only.

## Product questions still open
- Can a partnership involve more than two organisations?
- Should stage transitions be constrained or require mutual acceptance?
- Should workspace access be revoked when a user leaves a participating organisation or when a partnership closes/is archived?
- Are document uploads required, and what retention applies?
- What are user/organisation deletion, anonymisation and audit-log retention policies?
- Should organisation directory visibility be opt-in?
- Who needs ownership-transfer capability and what confirmation flow applies?

## Technical verification remaining
- CI pipeline configuration, deployment environment, backup/restore rehearsal.
- OpenAPI specification generation/sync.
- Frontend implementation and end-to-end mapping verification.
- Frontend/end-to-end verification once frontend exists.

## Issue template
### [ISSUE-ID] Title
- Status:
- Severity:
- Affected module:
- Evidence/reproduction:
- Expected:
- Actual:
- Proposed resolution:
- Owner:
