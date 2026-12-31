# Authentication Architecture

Status: **PARTIALLY IMPLEMENTED** — registration, login, rotating refresh sessions, logout, current user profile, and DB-backed request authentication are implemented and tested. Password reset, email verification and MFA are **NOT IMPLEMENTED**.

## Implemented design
- Passwords hashed with bcrypt (cost 12) via `backend/src/lib/password.ts`. Passwords are 12–128 characters and at most 72 UTF-8 bytes (bcrypt limit).
- Access token: JWT HS256, issuer `fmh-partnerhub`, `sub` = user id, `sid` = refresh session id, TTL from `JWT_ACCESS_TTL_SECONDS` (default 900s). Secret must be at least 32 characters and is validated at startup.
- Refresh token: 48 random bytes base64url, delivered only as an `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie scoped to `/api/v1/auth`. Only its SHA-256 hash is stored in `RefreshSession.tokenHash`.
- Rotation: refresh revokes the current session and creates a new session in the same family atomically; conditional update prevents concurrent double rotation. Reuse of a revoked token revokes the whole family.
- Revocation: `POST /auth/logout` revokes the session from cookie or Bearer token and clears the cookie. `requireAuth` checks the backing session on every request, so logout/revocation invalidates existing access tokens immediately.
- Authorisation is database-backed; JWT claims contain no roles or permissions. Organisation, partnership and workspace roles are read from the database per request.
- Login returns a generic `401 INVALID_CREDENTIALS` for unknown email or wrong password and performs a dummy bcrypt comparison for unknown emails.

## Workspace invitations (separate credential)
- Invitations use a 32-byte random `base64url` token, stored as SHA-256 hash, returned once to the inviter in the creation response. See `docs/03-api/INVITATION_API.md`.
- Acceptance requires an authenticated user whose email/user id matches the invitation plus the token; validation is atomic with membership creation.

## Configuration
Relevant env vars (validated in `backend/src/config/env.ts`): `JWT_SECRET` (min 32), `JWT_ACCESS_TTL_SECONDS` (60–3600, default 900), `REFRESH_TOKEN_TTL_DAYS` (1–90, default 30), `CORS_ORIGIN`.

## Remaining decisions/gaps
- Password reset and email verification flows (need provider decision; do not claim email delivery without configuration).
- CSRF protection relies on `SameSite=Lax`; if cross-site cookie use is required, add an explicit CSRF token strategy.
- Rate limiting is in-memory per process; use a shared store for multi-instance deployment.
- No refresh-session cleanup job for expired sessions.
