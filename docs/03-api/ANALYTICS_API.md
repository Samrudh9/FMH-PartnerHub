# Analytics API

Status: **IMPLEMENTED** (verified by `backend/tests/analytics.test.ts`). All routes require Bearer authentication and derive metrics from persisted records.

## Access
- Organisation endpoints require membership in the queried organisation (`404` otherwise).
- Workspace endpoint requires workspace membership (`404` otherwise).
- All metrics are computed over records within the verified scope; empty datasets return `0` counts and `0` rates (never division-by-zero/NaN).

## Endpoints

### `GET /api/v1/analytics/overview?organisationId=uuid` — Organisation member
Returns:
```json
{
  "organisationId": "uuid",
  "generatedAt": "ISO timestamp",
  "partnerships": { "total": 0, "active": 0, "byStage": {} },
  "outreach": { "total": 0, "last30Days": 0, "byType": {} },
  "followUps": { "total": 0, "pending": 0, "completed": 0, "overdue": 0 }
}
```
Formulas:
- Partnerships involving the organisation (owner or partner), grouped by stage. `active` = stages `IDENTIFIED`, `QUALIFYING`, `PROPOSAL`, `NEGOTIATION`, `AGREED`.
- Outreach activities where `organisationId` matches or `partnershipId` is one of the organisation's partnerships. `last30Days` uses rolling 30×24h from request time.
- Follow-ups in the same scope. `overdue` = status `PENDING` and `dueAt < now`. Follow-ups without a `dueAt` are not overdue.

### `GET /api/v1/analytics/partnerships?organisationId=uuid` — Organisation member
Returns `{ organisationId, generatedAt, total, active, byStage, agreed, closedLost, archived, agreedRate, transitionsLast30Days }`.
- `agreedRate = round(agreed / total * 10000) / 100` (percentage, 2 decimals; `0` when `total = 0`).
- `transitionsLast30Days` counts stage-history rows for the organisation's partnerships in the rolling last 30 days.

### `GET /api/v1/workspaces/:workspaceId/analytics` — Workspace member
Returns:
```json
{
  "workspaceId": "uuid",
  "workspaceStatus": "ACTIVE | ARCHIVED",
  "generatedAt": "ISO timestamp",
  "members": 0,
  "pendingInvitations": 0,
  "milestones": { "total": 0, "byStatus": {}, "completed": 0, "completionRate": 0 },
  "tasks": { "total": 0, "byStatus": {}, "completed": 0, "overdue": 0, "completionRate": 0 },
  "documents": { "total": 0 },
  "decisions": { "total": 0, "byStatus": {} }
}
```
Formulas:
- `members` = workspace membership rows.
- `pendingInvitations` = `PENDING` and not expired at request time.
- Milestone/task completion rates use the same 2-decimal percentage formula (`0` when total is 0).
- `tasks.overdue` = task due before `now` with status not in `DONE`/`CANCELLED`.
- Decisions grouped by status; documents count references (external URLs).

## Errors
`401`, `404` (scope not accessible), `422 VALIDATION_ERROR` (missing/invalid `organisationId`).

## Evidence
- `backend/src/modules/analytics/{constants,service,routes}.ts`
- Tests: `backend/tests/analytics.test.ts` (2 tests)
