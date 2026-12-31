# Security Requirements and Current Controls

## Implemented controls
- Server-side authentication middleware with DB-backed session validation on every protected request (`backend/src/middleware/auth.ts`).
- Database-backed authorisation: organisation membership/roles, partnership participation/manager roles, workspace membership/roles, and resource-level checks for milestones/tasks/documents/decisions (`backend/src/lib/access.ts`).
- Scoped resources conceal existence with `404` for non-members; visible-resource permission failures use `403`.
- Invitations: only SHA-256 token hashes stored; raw token returned once at creation; recipient email/user, token, pending status, expiry, revocation and workspace `ACTIVE` state validated atomically inside a transaction with conditional claim (`updateMany`) before membership creation; no outbound email exists.
- Invitation/workspace membership does not grant organisation permissions; organisation roles do not grant workspace access.
- Strict Zod validation for body/query/params with `.strict()` unknown-field rejection on write DTOs; UUID validation on path params (`backend/src/lib/validate.ts`, module `schemas.ts`).
- Explicit DTOs; password hashes and token hashes never returned; structured logger redacts authorization/cookie headers and secret fields.
- Bcrypt password hashing; refresh tokens stored as SHA-256 hashes; refresh rotation with reuse detection and family revocation.
- Helmet, CORS allowlist with credentials, JSON body limit 100kb, request IDs, generic 500 responses, `Cache-Control: no-store` on auth token responses.
- Auth rate limiting (30 requests / 15 min per IP outside tests).
- Audit log records for organisations, membership changes, partnerships/transitions, outreach/follow-ups, canvases, workspaces/members/invitations, milestones/tasks, documents/decisions. Workspace activity log for workspace-scoped actions.
- Parameterised Prisma operations; no raw SQL except `SELECT 1` readiness probe.
- Tests cover cross-tenant/cross-workspace isolation, role restrictions, viewer read-only access, invitation abuse/expiry/revocation/concurrency and validation (`backend/tests/*.test.ts`).

## Outstanding / limitations
- Password reset, email verification, MFA and CSRF tokens are not implemented.
- Rate limiter memory store is per-process; distributed deployment needs a shared store.
- Invitation tokens are delivered via API response only; no email provider integration exists.
- Uploaded files are not supported (documents are external URL references and are not fetched/proxied by the backend).
- Dependency audit: `npm audit --omit=dev` still reports high advisories in the Prisma CLI toolchain (`effect`, `mysql2` via `prisma@7.10.1`); no runtime import path identified. See `docs/06-tracking/KNOWN_ISSUES.md`.
- Backups, deployment controls, audit-log retention and refresh-session cleanup jobs are not implemented.
- Partnership transition matrix is not restricted (any stage change allowed by an owner/admin of a participating org).
