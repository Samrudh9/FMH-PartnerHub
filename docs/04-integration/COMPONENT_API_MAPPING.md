# Component-to-API Mapping

Status: **FRONTEND NOT IMPLEMENTED** — no component files exist. Backend endpoints below are implemented and tested.

| Intended component | Actual file path | Data required | API client function | Endpoint | User actions | Status |
|---|---|---|---|---|---|---|
| Dashboard summary cards | Not implemented | Counts/aggregates | Not implemented | GET `/api/v1/analytics/overview`, `/api/v1/analytics/partnerships` | Refresh/view | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Organisation directory | Not implemented | Organisation profiles | Not implemented | GET `/api/v1/organisations/directory` | Search/filter/page | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Organisation members | Not implemented | Member DTOs | Not implemented | `/api/v1/organisations/:id/members` | Add/change role/remove | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Partnership board | Not implemented | Stage-grouped opportunities | Not implemented | GET/POST/PATCH `/api/v1/partnerships`, stage transitions | Create/filter/transition | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Outreach form/history | Not implemented | Activity/follow-up DTOs | Not implemented | `/api/v1/outreach`, `/api/v1/follow-ups` | Record/filter/assign/complete | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Value canvas editor | Not implemented | Canvas arrays | Not implemented | `/api/v1/partnerships/:id/value-canvas`, PATCH `/api/v1/value-canvases/:id` | Edit/save | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Workspace members & invitations | Not implemented | Members/invitations | Not implemented | `/api/v1/workspaces/:id/members`, invitations endpoints | Invite/accept/reject/revoke/role | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Milestone/task list | Not implemented | Milestones/tasks | Not implemented | `/api/v1/workspaces/:id/milestones`, tasks endpoints | Create/assign/update | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Documents & decisions | Not implemented | Document/decision DTOs | Not implemented | workspace documents/decisions endpoints | Add/edit/delete/decide | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |
| Notification list | Not implemented | Notification DTOs | Not implemented | `/api/v1/notifications` | Read/mark read | Backend IMPLEMENTED; frontend NOT IMPLEMENTED |

Record component props, DTO types, validation, loading and error states when inspected.
