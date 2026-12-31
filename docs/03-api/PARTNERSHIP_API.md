# Partnership API

Status: **IMPLEMENTED** (verified by `backend/tests/partnerships.test.ts`). All routes require Bearer authentication.

## Access rules
- Read access requires membership in the owner organisation or (if set) the partner organisation. Non-participants receive `404`.
- Create requires membership in `ownerOrganisationId`.
- Update and stage transitions require an `OWNER` or `ADMIN` role in a participating organisation; plain `MEMBER`s receive `403`.
- Assumption: a partnership has one owner organisation and at most one partner organisation; the `ownerUserId` must be a member of the owner organisation.

## Endpoints

### `POST /api/v1/partnerships` — Organisation member
Body (`.strict()`):
```json
{
  "title": "Strategic Alliance",
  "description": "Optional",
  "ownerOrganisationId": "uuid",
  "partnerOrganisationId": "uuid | null (optional)",
  "ownerUserId": "uuid (optional, defaults to caller)"
}
```
- `title` 1–200; `description` max 4000.
- Creates the partnership in stage `IDENTIFIED` and an initial `PartnershipStageHistory` row in one transaction.
- Errors: `404` (owner org not visible / partner org missing / owner user not in owner org), `409 SAME_ORGANISATION`, `422 VALIDATION_ERROR`.
- Success `201`: Partnership DTO.

### `GET /api/v1/partnerships` — Authenticated
Query: `page`, `limit`, `stage` (enum), `organisationId` (must be one of caller's organisations else `404`), `q` (title contains, case-insensitive).
- Returns only partnerships involving the caller's organisations (or the requested organisation), ordered by `updatedAt` desc.
- Success `200`: `{ items: [Partnership DTO], pagination }`.

### `GET /api/v1/partnerships/:partnershipId` — Participating organisation member
- Success `200`: Partnership DTO + `stageHistory: [StageHistory DTO]` (newest first).

### `PATCH /api/v1/partnerships/:partnershipId` — Participating organisation owner/admin
Body (`.strict()`, at least one): `title`, `description` (nullable), `ownerUserId`, `partnerOrganisationId` (nullable).
- Validates same-organisation and owner-user membership. Success `200`: Partnership DTO.

### `POST /api/v1/partnerships/:partnershipId/stage-transitions` — Participating organisation owner/admin
Body (`.strict()`): `{ stage: PartnershipStage, note? (max 1000) }`.
- Same-stage transition returns `409 STAGE_UNCHANGED`; otherwise updates stage and appends history atomically. Any stage change is currently allowed (no transition matrix enforced).
- Success `201`: `{ partnership: Partnership DTO, transition: StageHistory DTO }`.

## DTOs and enums
- Partnership DTO: `id`, `title`, `description|null`, `stage`, `ownerOrganisationId`, `partnerOrganisationId|null`, `createdByUserId`, `ownerUserId`, `createdAt`, `updatedAt`.
- Stage enum: `IDENTIFIED`, `QUALIFYING`, `PROPOSAL`, `NEGOTIATION`, `AGREED`, `CLOSED_LOST`, `ARCHIVED`.
- StageHistory DTO: `id`, `partnershipId`, `fromStage|null`, `toStage`, `note|null`, `changedByUserId`, `createdAt`.

## Evidence
- `backend/src/modules/partnerships/{schemas,dto,service,routes}.ts`
- Tests: `backend/tests/partnerships.test.ts` (4 tests)
