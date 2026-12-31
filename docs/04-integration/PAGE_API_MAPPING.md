# Page-to-API Mapping

Status: **BACKEND VERIFIED / FRONTEND NOT IMPLEMENTED**. Frontend routes/pages do not exist yet; the table maps intended pages to implemented backend endpoints.

| Frontend page/route | User action | API method and endpoint | Response data needed | Auth/permission | Status |
|---|---|---|---|---|---|
| Dashboard | Load overview | GET `/api/v1/analytics/overview?organisationId=` | Counts, stage aggregates, overdue follow-ups | Organisation member | Backend IMPLEMENTED |
| Organisation directory | Search/filter | GET `/api/v1/organisations/directory?q=&industry=` | Public organisation profiles, pagination | Authenticated | Backend IMPLEMENTED |
| My organisations | List/manage | GET `/api/v1/organisations`, POST `/api/v1/organisations` | Organisation DTO + role | Authenticated | Backend IMPLEMENTED |
| Organisation details | View/update/members | GET/PATCH `/api/v1/organisations/:id`, `.../members` POST/PATCH/DELETE | Organisation/member DTOs | Member read; Owner/Admin write | Backend IMPLEMENTED |
| Partnership pipeline | List/filter | GET `/api/v1/partnerships` | Partnership summaries, pagination | Participating org member | Backend IMPLEMENTED |
| Partnership details | View/update/stage | GET/PATCH `/api/v1/partnerships/:id`, POST `.../stage-transitions` | Partnership DTO/history | Participant read; Owner/Admin write | Backend IMPLEMENTED |
| Outreach & follow-ups | Record/list/complete | POST/GET/PATCH `/api/v1/outreach`, `/api/v1/follow-ups` | Activity/follow-up DTOs | Scoped participant/assignee | Backend IMPLEMENTED |
| Value canvas | View/edit | POST/GET `/api/v1/partnerships/:id/value-canvas`, PATCH `/api/v1/value-canvases/:id` | Canvas DTO | Partnership participant | Backend IMPLEMENTED |
| Workspace | View/manage shared work | `/api/v1/workspaces/:id`, members, activity, documents, decisions, milestones | Workspace-related DTOs | Workspace member; editors for writes | Backend IMPLEMENTED |
| Invitations | Invite/accept/reject/revoke | `/api/v1/workspaces/:id/invitations`, `/api/v1/invitations...` | Invitation/membership DTOs | Owner/Admin or intended recipient | Backend IMPLEMENTED |
| Milestones | Update progress | POST/GET milestones, PATCH `/api/v1/milestones/:id`, tasks | Milestone/task DTOs | Workspace editor; assignee status | Backend IMPLEMENTED |
| Notifications | View/mark read | GET `/api/v1/notifications`, POST `.../read-all`, PATCH `.../:id/read` | Notification DTOs, `unreadCount` | Owner of notification | Backend IMPLEMENTED |
| Workspace analytics | Load metrics | GET `/api/v1/workspaces/:id/analytics` | Progress metrics | Workspace member | Backend IMPLEMENTED |

For each actual frontend page, add loading/empty/error behaviour, query invalidation strategy and exact field names.
