# Mutual Value Canvas API

Status: **IMPLEMENTED** (verified by `backend/tests/value-canvas.test.ts`). All routes require Bearer authentication and partnership access (member of owner or partner organisation); non-participants receive `404`.

## Endpoints

### `POST /api/v1/partnerships/:partnershipId/value-canvas` — Partnership participant
Creates the single canvas for a partnership (unique `partnershipId`).
Body (`.strict()`), all fields optional except `title`:
```json
{
  "title": "Shared Value Plan",
  "summary": "Optional",
  "status": "DRAFT | ACTIVE | ARCHIVED",
  "contributions": [{ "organisationId": "optional uuid", "description": "...", "expectedBenefit": "..." }],
  "objectives": [{ "title": "...", "description": "...", "successCriteria": "..." }],
  "resources": ["..."],
  "risks": [{ "title": "...", "description": "...", "severity": "LOW | MEDIUM | HIGH" }],
  "dependencies": ["..."],
  "successCriteria": ["..."]
}
```
- `title` 1–200, `summary` max 4000; arrays max 100 entries, strings bounded (500–1000 chars); risk `severity` defaults `MEDIUM`.
- Omitted arrays are persisted as `[]`.
- Errors: duplicate canvas `409 CANVAS_EXISTS`, invalid payload `422`.
- Success `201`: Canvas DTO. Audit `VALUE_CANVAS_CREATED`.

### `GET /api/v1/partnerships/:partnershipId/value-canvas` — Partnership participant
- Success `200`: Canvas DTO. Missing canvas `404`.

### `PATCH /api/v1/value-canvases/:canvasId` — Partnership participant
Body (`.strict()`, at least one): any create field with `summary` nullable; arrays replace the stored arrays when supplied.
- Records `updatedByUserId` as caller. Audit `VALUE_CANVAS_UPDATED`.
- Success `200`: Canvas DTO.

## Access assumption
Any member of a participating organisation may create/edit the canvas (product may later restrict to managers).

## DTO
`{ id, partnershipId, title, summary|null, status, contributions, objectives, resources, risks, dependencies, successCriteria, createdByUserId, updatedByUserId|null, createdAt, updatedAt }`.

## Evidence
- `backend/src/modules/value-canvas/{schemas,service,routes}.ts`
- Tests: `backend/tests/value-canvas.test.ts` (2 tests)
