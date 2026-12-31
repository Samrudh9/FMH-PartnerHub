# Frontend–Backend Mapping

Status: **BACKEND IMPLEMENTED; FRONTEND NOT IMPLEMENTED** — `frontend/` is empty, so no frontend page/component/API-client links exist yet. Backend routes and tests exist for all product modules.

## End-to-end traceability
```mermaid
flowchart TD
  P[Frontend Page] --> C[Feature Component]
  C --> Q[API Hook / Client]
  Q --> H[HTTP Endpoint]
  H --> R[Backend Route]
  R --> A[Authentication and Authorisation]
  A --> CT[Controller]
  CT --> S[Service / Business Rules]
  S --> PR[Prisma]
  PR --> DB[(PostgreSQL)]
```
The pipeline from `R` through `DB` is implemented for all documented backend modules; `P`–`Q` are not implemented.

## Mapping table
| Product feature | Frontend route/page | Component | API client | Endpoint | Backend module | Data entities | Status |
|---|---|---|---|---|---|---|---|
| Authentication | Not implemented | Not implemented | Not implemented | `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout` | `backend/src/modules/auth` | User, RefreshSession | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Current user profile | Not implemented | Not implemented | Not implemented | `GET/PATCH /api/v1/users/me` | `backend/src/modules/users` | User | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Organisation management & directory | Not implemented | Not implemented | Not implemented | `POST/GET /api/v1/organisations`, `GET /api/v1/organisations/directory`, `GET/PATCH .../:id`, `.../members` create/patch/delete | `backend/src/modules/organisations` | Organisation, OrganisationMember | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Health/readiness | N/A | N/A | N/A | `GET /health/live`, `/health/ready` | `backend/src/modules/health` | — | Backend IMPLEMENTED |
| Partnership pipeline | Not implemented | Not implemented | Not implemented | `POST/GET /api/v1/partnerships`, `GET/PATCH .../:id`, `POST .../:id/stage-transitions` | `backend/src/modules/partnerships` | Partnership, PartnershipStageHistory | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Outreach & follow-ups | Not implemented | Not implemented | Not implemented | `POST/GET/PATCH /api/v1/outreach`, `POST/GET/PATCH /api/v1/follow-ups` | `backend/src/modules/outreach` | OutreachActivity, FollowUp | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Mutual Value Canvas | Not implemented | Not implemented | Not implemented | `POST/GET /api/v1/partnerships/:id/value-canvas`, `PATCH /api/v1/value-canvases/:id` | `backend/src/modules/value-canvas` | MutualValueCanvas | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Joint workspace & members | Not implemented | Not implemented | Not implemented | `POST /api/v1/partnerships/:id/workspace`, `GET/PATCH /api/v1/workspaces...`, members/activity | `backend/src/modules/workspaces` | Workspace, WorkspaceMember, WorkspaceActivity | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Invitations | Not implemented | Not implemented | Not implemented | `POST/GET /api/v1/workspaces/:id/invitations`, `/invitations`, accept/reject/revoke | `backend/src/modules/invitations` | WorkspaceInvitation | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Milestones/tasks | Not implemented | Not implemented | Not implemented | `POST/GET /api/v1/workspaces/:id/milestones`, `PATCH /milestones/:id`, `POST /milestones/:id/tasks`, `PATCH /tasks/:id` | `backend/src/modules/milestones` | Milestone, Task | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Documents & decisions | Not implemented | Not implemented | Not implemented | `GET/POST /api/v1/workspaces/:id/documents`, `PATCH/DELETE /documents/:id`, decisions equivalents | `backend/src/modules/collaboration` | WorkspaceDocument, WorkspaceDecision | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Notifications | Not implemented | Not implemented | Not implemented | `GET /api/v1/notifications`, `POST /notifications/read-all`, `PATCH /notifications/:id/read` | `backend/src/modules/notifications` | Notification | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Analytics | Not implemented | Not implemented | Not implemented | `GET /api/v1/analytics/overview`, `/analytics/partnerships`, `/workspaces/:id/analytics` | `backend/src/modules/analytics` | Derived from persisted records | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |

## Required evidence
When frontend work begins, populate actual page paths, component paths, API client methods, schema models and tests here. Do not treat proposed frontend rows as implemented.
