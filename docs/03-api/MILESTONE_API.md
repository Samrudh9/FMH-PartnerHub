# Milestone and Task API

Status: **IMPLEMENTED** (verified by `backend/tests/milestones.test.ts`). All routes require Bearer authentication and workspace membership (`404` for non-members). Archived workspaces reject writes with `409 WORKSPACE_ARCHIVED`.

## Endpoints

### `POST /api/v1/workspaces/:workspaceId/milestones` — Workspace editor (`OWNER|ADMIN|MEMBER`)
Body (`.strict()`): `{ title, description?, dueAt? }` (`title` 1–200, description max 4000, dueAt ISO date or null).
- Starts as `NOT_STARTED`. Success `201`: Milestone DTO (with empty `tasks`). Activity/audit `MILESTONE_CREATED`. Viewers get `403`.

### `GET /api/v1/workspaces/:workspaceId/milestones` — Workspace member
Query: `page`, `limit`, `status` (`NOT_STARTED|IN_PROGRESS|COMPLETED`).
- Ordered by `dueAt` asc then `createdAt` desc; each milestone includes tasks ordered by `createdAt` asc.
- Success `200`: `{ items: [Milestone DTO], pagination }`.

### `PATCH /api/v1/milestones/:milestoneId` — Workspace editor
Body (`.strict()`, at least one): `title`, `description` (nullable), `dueAt` (nullable), `status`.
- Setting `status: "COMPLETED"` records `completedAt`; other statuses clear it. Activity/audit recorded. Success `200`: Milestone DTO.

### `POST /api/v1/milestones/:milestoneId/tasks` — Workspace editor
Body (`.strict()`): `{ title, description?, dueAt?, assignedToUserId?, assignedOrganisationId? }`.
- `assignedToUserId` must be a workspace member (`403` otherwise); `assignedOrganisationId` must be the partnership's owner or partner organisation (`403` otherwise).
- Notifies an assignee other than creator with `TASK_ASSIGNED`.
- Success `201`: Task DTO. Activity/audit `TASK_CREATED`.

### `PATCH /api/v1/tasks/:taskId` — Workspace editor or task assignee
Body (`.strict()`, at least one): `title`, `description` (nullable), `dueAt` (nullable), `status` (`TODO|IN_PROGRESS|DONE|CANCELLED`), `assignedToUserId` (nullable), `assignedOrganisationId` (nullable).
- Viewers who are not the task assignee receive `403`. A non-editor assignee may only update `status` (`403` for other fields).
- Assignment validation as above. Notifies a new assignee. `DONE` sets `completedAt`; other statuses clear it.
- Task DTO includes computed `isOverdue` (`dueAt < now` and status not `DONE`/`CANCELLED`).
- Success `200`: Task DTO.

## DTOs and enums
- Milestone DTO: `{ id, workspaceId, title, description|null, dueAt|null, status, completedAt|null, createdByUserId, createdAt, updatedAt, tasks: [Task DTO] }`.
- Task DTO: `{ id, milestoneId, title, description|null, status, dueAt|null, isOverdue, assignedToUserId|null, assignedOrganisationId|null, completedAt|null, createdByUserId, createdAt, updatedAt }`.
- Milestone status: `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`; task status: `TODO`, `IN_PROGRESS`, `DONE`, `CANCELLED`.

## Evidence
- `backend/src/modules/milestones/{schemas,service,routes}.ts`
- Tests: `backend/tests/milestones.test.ts` (2 tests)
