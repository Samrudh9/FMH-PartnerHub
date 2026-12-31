# Outreach and Follow-up API

Status: **IMPLEMENTED** (verified by `backend/tests/outreach.test.ts`). All routes require Bearer authentication.

All records are manually entered; no external communication provider is integrated and no messages are sent.

## Endpoints

### `POST /api/v1/outreach` — Authenticated with scope access
Body (`.strict()`): `{ organisationId?, partnershipId?, type, subject, notes?, occurredAt }`.
- At least one of `organisationId` / `partnershipId` is required (`422` otherwise).
- Caller must be a member of `organisationId` and/or have access to `partnershipId` (`404` otherwise).
- `type`: `CALL | MEETING | EMAIL | OTHER`; `subject` 1–200; `notes` max 4000; `occurredAt` ISO date string.
- Success `201`: Outreach DTO. Audit `OUTREACH_CREATED`.

### `GET /api/v1/outreach` — Authenticated
Query: `page`, `limit`, `organisationId`, `partnershipId`, `type`, `from`, `to` (ISO dates).
- If an explicit scope filter is supplied, caller access to it is verified (`404` otherwise).
- Returns activities scoped to caller's organisations or accessible partnerships, ordered by `occurredAt` desc.
- Success `200`: `{ items: [Outreach DTO], pagination }`.

### `PATCH /api/v1/outreach/:activityId` — Creator or scope manager
Body (`.strict()`, at least one): `type`, `subject`, `notes` (nullable), `occurredAt`.
- Non-visible activity returns `404`; visible but non-manager/non-creator returns `403`. Audit `OUTREACH_UPDATED`.
- Success `200`: Outreach DTO.

### `POST /api/v1/follow-ups` — Authenticated with scope access
Body (`.strict()`):
```json
{
  "title": "Send proposal",
  "notes": "Optional",
  "dueAt": "ISO date | null (optional)",
  "assignedToUserId": "uuid (optional)",
  "outreachActivityId": "uuid (optional)",
  "organisationId": "uuid (optional)",
  "partnershipId": "uuid (optional)"
}
```
- Requires at least one of `outreachActivityId`, `organisationId`, `partnershipId` (`422` otherwise). Scope is inherited from the outreach activity when present.
- Caller must have access to all supplied scopes. If `assignedToUserId` is supplied, the user must exist and belong to a participating organisation (`403` otherwise).
- Notifies an assignee other than the creator with `FOLLOW_UP_ASSIGNED`.
- Success `201`: Follow-up DTO. Audit `FOLLOW_UP_CREATED`.

### `GET /api/v1/follow-ups` — Authenticated
Query: `page`, `limit`, `organisationId`, `partnershipId`, `status` (`PENDING|COMPLETED|CANCELLED`), `mine=true|false`.
- Returns follow-ups scoped to caller's organisations/partnerships, or assigned to/created by the caller.
- Success `200`: `{ items: [Follow-up DTO], pagination }`.

### `PATCH /api/v1/follow-ups/:followUpId` — Assignee, creator or scope manager
Body (`.strict()`, at least one): `title`, `notes` (nullable), `dueAt` (nullable), `status`, `assignedToUserId` (nullable).
- Only creator or scope manager may reassign (`403` otherwise); new assignee must belong to a participating organisation.
- Setting `status: "COMPLETED"` sets `completedAt`; moving away clears it.
- Notifies a newly assigned user with `FOLLOW_UP_ASSIGNED`. Audit `FOLLOW_UP_UPDATED` / `FOLLOW_UP_COMPLETED`.
- Success `200`: Follow-up DTO.

## DTOs
- Outreach DTO: `id`, `organisationId|null`, `partnershipId|null`, `type`, `subject`, `notes|null`, `occurredAt`, `createdByUserId`, `createdAt`, `updatedAt`.
- Follow-up DTO: `id`, `title`, `notes|null`, `dueAt|null`, `status`, `assignedToUserId|null`, `outreachActivityId|null`, `organisationId|null`, `partnershipId|null`, `createdByUserId`, `completedAt|null`, `createdAt`, `updatedAt`.

## Evidence
- `backend/src/modules/outreach/{schemas,service,routes}.ts`
- Tests: `backend/tests/outreach.test.ts` (3 tests)
