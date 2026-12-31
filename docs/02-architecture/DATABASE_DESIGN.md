# Database Design

Status: **IMPLEMENTED** for all models below, verified in `backend/prisma/schema.prisma` and migrations under `backend/prisma/migrations/` (latest domain migration `20261231103815_domain_modules`).

## Stack
Prisma 7.10.1 with `@prisma/adapter-pg` on PostgreSQL 17. UUID primary keys, `timestamp(3)` timestamps written as UTC instants and serialised as ISO 8601 UTC strings.

## Models (implemented)
- `User`: `id`, unique `email`, `passwordHash`, `name`, timestamps.
- `RefreshSession`: `id`, `userId` (cascade), unique `tokenHash` (SHA-256 of refresh token), `familyId`, `expiresAt`, `revokedAt`, `createdAt`; indexes on `userId`, `familyId`.
- `Organisation`: `id`, `name`, `description?`, `website?`, `industry?`, timestamps.
- `OrganisationMember`: `id`, `organisationId` (cascade), `userId` (cascade), `role` enum `OrgRole (OWNER|ADMIN|MEMBER)`, timestamps; unique `(organisationId, userId)`.
- `Partnership`: `id`, `title`, `description?`, `stage` enum `PartnershipStage (IDENTIFIED|QUALIFYING|PROPOSAL|NEGOTIATION|AGREED|CLOSED_LOST|ARCHIVED)`, `ownerOrganisationId` (Restrict), optional `partnerOrganisationId` (Restrict), `createdByUserId`, `ownerUserId` (Restrict), timestamps.
- `PartnershipStageHistory`: `id`, `partnershipId` (cascade), `fromStage?`, `toStage`, `note?`, `changedByUserId` (Restrict), `createdAt`.
- `OutreachActivity`: `id`, optional `organisationId`/`partnershipId` (cascade), `type` enum `OutreachType (CALL|MEETING|EMAIL|OTHER)`, `subject`, `notes?`, `occurredAt`, `createdByUserId`, timestamps.
- `FollowUp`: `id`, `title`, `notes?`, `dueAt?`, `status` enum `FollowUpStatus (PENDING|COMPLETED|CANCELLED)`, optional `assignedToUserId` (SetNull), optional `outreachActivityId` (SetNull), optional `organisationId`/`partnershipId` (cascade), `createdByUserId`, `completedAt?`, timestamps.
- `MutualValueCanvas`: unique `partnershipId` (cascade) — one per partnership; `title`, `summary?`, `status` enum `ValueCanvasStatus (DRAFT|ACTIVE|ARCHIVED)`, JSON arrays `contributions`, `objectives`, `resources`, `risks`, `dependencies`, `successCriteria`, `createdByUserId`, `updatedByUserId?` (SetNull), timestamps.
- `Workspace`: unique `partnershipId` (cascade) — one per partnership; `name`, `description?`, `status` enum `WorkspaceStatus (ACTIVE|ARCHIVED)`, `createdByUserId`, timestamps.
- `WorkspaceMember`: `id`, `workspaceId` (cascade), `userId` (cascade), `role` enum `WorkspaceRole (OWNER|ADMIN|MEMBER|VIEWER)`, timestamps; unique `(workspaceId, userId)`.
- `WorkspaceInvitation`: `id`, `workspaceId` (cascade), `invitedEmail`, optional `invitedUserId` (SetNull), `role` (`WorkspaceRole`, default `MEMBER`), unique `tokenHash` (SHA-256; raw token never stored), `status` enum `InvitationStatus (PENDING|ACCEPTED|REJECTED|REVOKED|EXPIRED)`, `expiresAt`, `createdByUserId` (Restrict), `acceptedAt?`, `rejectedAt?`, `revokedAt?`, timestamps.
- `WorkspaceActivity`: `id`, `workspaceId` (cascade), optional `actorUserId` (SetNull), `action`, `entityType`, optional `entityId`, `metadata` JSON?, `createdAt`.
- `WorkspaceDocument`: `id`, `workspaceId` (cascade), `title`, `url` (external http/https reference), `description?`, `createdByUserId`, timestamps.
- `WorkspaceDecision`: `id`, `workspaceId` (cascade), `title`, `description?`, `status` enum `DecisionStatus (PROPOSED|APPROVED|REJECTED)`, `createdByUserId`, optional `decidedByUserId` (SetNull), `decidedAt?`, timestamps.
- `Milestone`: `id`, `workspaceId` (cascade), `title`, `description?`, `dueAt?`, `status` enum `MilestoneStatus (NOT_STARTED|IN_PROGRESS|COMPLETED)`, `completedAt?`, `createdByUserId`, timestamps.
- `Task`: `id`, `milestoneId` (cascade), `title`, `description?`, `status` enum `TaskStatus (TODO|IN_PROGRESS|DONE|CANCELLED)`, `dueAt?`, optional `assignedToUserId`/`assignedOrganisationId` (SetNull), `completedAt?`, `createdByUserId`, timestamps.
- `Notification`: `id`, `userId` (cascade), `type`, `title`, `message`, `data` JSON?, `readAt?`, `createdAt`.
- `AuditLog`: `id`, optional `actorUserId` (SetNull), `action`, `entityType`, `entityId`, `metadata` JSON?, `createdAt`.

## Multi-tenancy and integrity
- Organisation-scoped queries resolve membership from `OrganisationMember`; non-members receive `404`.
- Partnership reads require membership in a participating organisation.
- Workspace reads/writes require a `WorkspaceMember` row; organisation roles alone do not grant workspace access.
- Invitation acceptance validates recipient, token hash, pending state, expiry, workspace `ACTIVE` and existing membership, and atomically claims the invitation via conditional `updateMany` before inserting `WorkspaceMember` in one transaction.
- Multi-record writes (organisation creation/members, partnership creation/transitions, workspace creation/invitations, milestones/tasks, documents/decisions) use transactions.

## Migrations
- `20261231101811_init` — users, refresh sessions, organisations, organisation members.
- `20261231103815_domain_modules` — all domain enums/models above and indexes/FKs.
- Apply with `npm run db:migrate` (dev) or `npm run db:deploy` (CI/prod). Tests apply migrations to an isolated DB via `backend/tests/global-setup.ts`.

## Not modelled / deferred
- Uploaded files (documents are external URLs only).
- Ownership transfer workflow history, soft-delete/retention policies, email delivery outbox, refresh-session cleanup metadata.
- More than two organisations per partnership (currently one owner + optional partner).
