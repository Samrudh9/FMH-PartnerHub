# Organisation API

Status: **IMPLEMENTED** (verified by `backend/tests/organisations.test.ts` and `backend/tests/organisations-members.test.ts`). Ownership transfer is **NOT IMPLEMENTED**.

All routes require a valid Bearer access token. Organisation membership is resolved from the database on each request; non-members receive `404 NOT_FOUND` for organisation resources.

## Endpoints

### `POST /api/v1/organisations` — Authenticated
Body (`.strict()`): `{ name, description?, website?, industry? }`.
- `name` 1–150; `description` max 2000; `website` http/https URL max 500; `industry` max 100. Optional fields may be omitted.
- Creates the organisation, an `OWNER` membership and audit records atomically.
- Success `201`: Organisation DTO + `role: "OWNER"`.

### `GET /api/v1/organisations` — Authenticated
Query: `page`, `limit`.
- Lists only organisations where the caller has a membership, newest membership first. Returns `{ items: [Organisation DTO + role], pagination }`.

### `GET /api/v1/organisations/directory` — Authenticated
Query: `page`, `limit`, `q` (max 100, case-insensitive contains over name/description/industry), `industry` (exact, case-insensitive).
- Searches all organisation profiles in the authenticated directory. Returns public profile fields only (`id`, `name`, `description`, `website`, `industry`, `createdAt`, `updatedAt`) with pagination; no membership/member data.
- Assumption: every authenticated user may view public organisation profile fields; detailed records and member lists remain membership-scoped.

### `GET /api/v1/organisations/:organisationId` — Organisation member
- Success `200`: Organisation DTO + caller's `role`.

### `PATCH /api/v1/organisations/:organisationId` — Owner or Admin
Body (`.strict()`, at least one field): `name`, `description` (nullable), `website` (http/https URL, nullable), `industry` (nullable).
- `MEMBER` receives `403`; non-member `404`. Success `200`: updated Organisation DTO + role.

### `GET /api/v1/organisations/:organisationId/members` — Organisation member
Query: `page`, `limit`. Success `200`: `{ items: [Member DTO], pagination }`.
- Member DTO: `{ id, userId, name, email, role, joinedAt }`.

### `POST /api/v1/organisations/:organisationId/members` — Owner or Admin
Body (`.strict()`): `{ email, role? }` where `role` is `ADMIN` or `MEMBER` (default `MEMBER`).
- Adds an **existing registered user** by email; unknown email returns `404`. Duplicate returns `409 ALREADY_MEMBER`.
- Success `201`: Member DTO. Audit record `ORGANISATION_MEMBER_ADDED`.
- Assumption: no email invitation flow exists for organisations; only registered users can be added.

### `PATCH /api/v1/organisations/:organisationId/members/:userId` — Owner or Admin
Body (`.strict()`): `{ role: "ADMIN" | "MEMBER" }`.
- `OWNER` membership cannot be changed here (`403`); ownership transfer is not implemented.
- Admins cannot promote other users to `ADMIN` or change another admin's role; owners can.
- Success `200`: Member DTO. Audit record `ORGANISATION_MEMBER_ROLE_UPDATED`.

### `DELETE /api/v1/organisations/:organisationId/members/:userId` — Owner/Admin or self
- Owners cannot be removed (`403`); admins cannot remove owners or other admins.
- Any member may remove themselves (leave).
- Success `204`. Audit record `ORGANISATION_MEMBER_REMOVED`.

## DTOs and enums
- Organisation DTO: `id`, `name`, `description|null`, `website|null`, `industry|null`, `createdAt`, `updatedAt`; scoped responses add `role`.
- Enum `role`: `OWNER`, `ADMIN`, `MEMBER`.

## Evidence
- `backend/src/modules/organisations/{schemas,service,routes,dto}.ts`
- Schema/migrations: `backend/prisma/migrations/20261231101811_init`, `20261231103815_domain_modules`
- Tests: `backend/tests/organisations.test.ts` (7 tests), `backend/tests/organisations-members.test.ts` (2 tests)
