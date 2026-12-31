# Field Mapping

Status: backend DTOs are implemented for all modules; **no frontend exists yet** (`frontend/` is empty), so frontend properties remain NOT IMPLEMENTED and frontend–backend verification is pending. Exact backend DTOs are documented in `docs/03-api/*.md`.

| Domain | API properties (backend DTO) | Prisma source | Notes | Status |
|---|---|---|---|---|
| User | `id`, `email`, `name`, `createdAt`, `updatedAt` | User | Never returns `passwordHash` | Backend IMPLEMENTED |
| Auth | `accessToken`, `expiresIn`; cookie `fmh_refresh` | RefreshSession | Cookie HttpOnly; never JSON refresh token | Backend IMPLEMENTED |
| Organisation | `id`, `name`, `description`, `website`, `industry`, `createdAt`, `updatedAt`, `role?` | Organisation + OrganisationMember | `role` on scoped responses; `null` allowed for optional profile fields on update | Backend IMPLEMENTED |
| Organisation member | `id`, `userId`, `name`, `email`, `role`, `joinedAt` | OrganisationMember + User | Roles `OWNER/ADMIN/MEMBER` | Backend IMPLEMENTED |
| Partnership | `id`, `title`, `description`, `stage`, `ownerOrganisationId`, `partnerOrganisationId`, `createdByUserId`, `ownerUserId`, `createdAt`, `updatedAt`, `stageHistory?` | Partnership, PartnershipStageHistory | Stage enum documented in `PARTNERSHIP_API.md` | Backend IMPLEMENTED |
| Outreach | `id`, `organisationId`, `partnershipId`, `type`, `subject`, `notes`, `occurredAt`, `createdByUserId`, `createdAt`, `updatedAt` | OutreachActivity | No delivery status (manual records) | Backend IMPLEMENTED |
| Follow-up | `id`, `title`, `notes`, `dueAt`, `status`, `assignedToUserId`, `outreachActivityId`, `organisationId`, `partnershipId`, `createdByUserId`, `completedAt`, `createdAt`, `updatedAt` | FollowUp | `status` PENDING/COMPLETED/CANCELLED | Backend IMPLEMENTED |
| Value canvas | `id`, `partnershipId`, `title`, `summary`, `status`, `contributions`, `objectives`, `resources`, `risks`, `dependencies`, `successCriteria`, `createdByUserId`, `updatedByUserId`, `createdAt`, `updatedAt` | MutualValueCanvas (JSON arrays) | Array element shapes in `VALUE_CANVAS_API.md` | Backend IMPLEMENTED |
| Workspace | `id`, `partnershipId`, `name`, `description`, `status`, `createdByUserId`, `createdAt`, `updatedAt`, `role?` | Workspace + WorkspaceMember | `role` in member-scoped responses | Backend IMPLEMENTED |
| Workspace member | `id`, `userId`, `name`, `email`, `role`, `joinedAt` | WorkspaceMember + User | Roles `OWNER/ADMIN/MEMBER/VIEWER` | Backend IMPLEMENTED |
| Invitation | `id`, `workspaceId`, `invitedEmail`, `invitedUserId`, `role`, `status`, `expiresAt`, `createdByUserId`, `acceptedAt`, `rejectedAt`, `revokedAt`, `createdAt`, `updatedAt`; creation adds `invitationToken` | WorkspaceInvitation | `tokenHash` never exposed; raw token returned once | Backend IMPLEMENTED |
| Workspace activity | `id`, `actorUserId`, `action`, `entityType`, `entityId`, `metadata`, `createdAt` | WorkspaceActivity | — | Backend IMPLEMENTED |
| Milestone | `id`, `workspaceId`, `title`, `description`, `dueAt`, `status`, `completedAt`, `createdByUserId`, `createdAt`, `updatedAt`, `tasks` | Milestone + Task | Status NOT_STARTED/IN_PROGRESS/COMPLETED | Backend IMPLEMENTED |
| Task | `id`, `milestoneId`, `title`, `description`, `status`, `dueAt`, `isOverdue`, `assignedToUserId`, `assignedOrganisationId`, `completedAt`, `createdByUserId`, `createdAt`, `updatedAt` | Task | `isOverdue` computed | Backend IMPLEMENTED |
| Document | `id`, `workspaceId`, `title`, `url`, `description`, `createdByUserId`, `createdAt`, `updatedAt` | WorkspaceDocument | URL must be http/https | Backend IMPLEMENTED |
| Decision | `id`, `workspaceId`, `title`, `description`, `status`, `createdByUserId`, `decidedByUserId`, `decidedAt`, `createdAt`, `updatedAt` | WorkspaceDecision | Status PROPOSED/APPROVED/REJECTED | Backend IMPLEMENTED |
| Notification | `id`, `type`, `title`, `message`, `data`, `readAt`, `createdAt`; list adds `unreadCount` | Notification | In-app only | Backend IMPLEMENTED |
| Analytics | See `ANALYTICS_API.md` | Derived queries | Scoped formulas | Backend IMPLEMENTED |

## Mapping rules
- Distinguish omitted from explicit `null`; update schemas document nullable fields.
- Use consistent camelCase JSON properties and ISO 8601 UTC timestamps.
- Enums are upper snake case as documented per module.
- Never expose internal fields (`passwordHash`, `tokenHash`) or raw ORM records.
- Frontend property mappings remain NOT IMPLEMENTED until a frontend exists.
