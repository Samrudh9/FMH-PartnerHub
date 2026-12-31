# Authentication API

Status: **IMPLEMENTED** for the endpoints below (verified by `backend/tests/auth.test.ts`). Password reset and email verification remain **NOT IMPLEMENTED**.

Base path: `/api/v1`. Responses use the shared envelope from `API_CONTRACT.md`. Auth responses set `Cache-Control: no-store`.

## Endpoints

### `POST /api/v1/auth/register` — Public, rate limited
Request body (`.strict()` — unknown fields rejected):
```json
{ "email": "user@example.com", "password": "at-least-12-chars", "name": "User Name" }
```
- Email is trimmed, lowercased and validated (max 254).
- Password: 12–128 characters, at most 72 UTF-8 bytes (bcrypt limit).
- Name: trimmed, 1–100 characters.
- Success `201`: `data` = User DTO `{ id, email, name, createdAt, updatedAt }`.
- Errors: `409 EMAIL_IN_USE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.
- Never returns password or password hash. Does not log the user in automatically.

### `POST /api/v1/auth/login` — Public, rate limited
Request body (`.strict()`): `{ "email": "...", "password": "..." }`
- Success `200`: `data` = `{ user: User DTO, accessToken, expiresIn }`.
- Refresh token is returned only as cookie `fmh_refresh`: `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/api/v1/auth`, `Max-Age` from `REFRESH_TOKEN_TTL_DAYS`.
- Errors: `401 INVALID_CREDENTIALS` (same message for unknown email and wrong password), `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.
- Unknown-email path performs a dummy bcrypt comparison to reduce timing enumeration.

### `POST /api/v1/auth/refresh` — Refresh cookie, rate limited
No request body. Reads `fmh_refresh` cookie.
- Success `200`: new `{ user, accessToken, expiresIn }` and rotated `fmh_refresh` cookie with a new session id.
- Prior session is revoked in a transaction with conditional update; concurrent rotation loses safely and revokes the family.
- Reuse of an already-revoked token returns `401 INVALID_REFRESH_TOKEN` and revokes all active sessions in the token family.
- Expired/unknown/missing cookie returns `401 INVALID_REFRESH_TOKEN`.

### `POST /api/v1/auth/logout` — Refresh cookie or Bearer access token
- With refresh cookie: revokes the matching refresh session.
- Without cookie but with valid Bearer token: revokes the session referenced by the token (`sid`).
- Success `204` with no body and clears the refresh cookie.
- Neither credential present: `401 UNAUTHENTICATED`.

### `GET /api/v1/users/me` — Authenticated
Bearer access token required. Every request verifies the JWT (HS256, issuer `fmh-partnerhub`, 15-minute default TTL) and checks the backing refresh session in the database is active (not revoked/expired).
- Success `200`: User DTO.
- Errors: `401 UNAUTHENTICATED` / `INVALID_TOKEN`.

### `PATCH /api/v1/users/me` — Authenticated
Request body (`.strict()`): `{ "name": "New Name" }` (1–100 chars, trimmed). Unknown fields such as `email` or `role` are rejected.
- Success `200`: updated User DTO.
- Errors: `401`, `422 VALIDATION_ERROR`.

## Implementation evidence
- Routes: `backend/src/modules/auth/routes.ts`, `backend/src/modules/users/routes.ts`
- Controllers: `backend/src/modules/auth/controller.ts`, `backend/src/modules/users/`
- Services: `backend/src/modules/auth/service.ts`, `backend/src/modules/users/service.ts`
- Auth middleware: `backend/src/middleware/auth.ts`
- Tokens/passwords: `backend/src/lib/tokens.ts`, `backend/src/lib/password.ts` (bcrypt cost 12)
- Rate limit: `backend/src/middleware/rate-limit.ts` (in-memory; 30 requests / 15 min per IP outside tests)
- Tests: `backend/tests/auth.test.ts` (11 tests covering register, validation, duplicate, login, cookies, profile, mass assignment, refresh rotation/reuse, expiry, logout, malformed input)
