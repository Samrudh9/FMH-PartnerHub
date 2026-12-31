# Entity Relationship Diagram

Status: **IMPLEMENTED** (matches `backend/prisma/schema.prisma` as of 2026-12-31).

```mermaid
erDiagram
  USER ||--o{ REFRESH_SESSION : owns
  USER ||--o{ ORGANISATION_MEMBER : joins
  ORGANISATION ||--o{ ORGANISATION_MEMBER : has
  USER ||--o{ PARTNERSHIP : creates
  USER ||--o{ PARTNERSHIP : owns
  ORGANISATION ||--o{ PARTNERSHIP : owner
  ORGANISATION ||--o{ PARTNERSHIP : partner
  PARTNERSHIP ||--o{ PARTNERSHIP_STAGE_HISTORY : records
  PARTNERSHIP ||--o| MUTUAL_VALUE_CANVAS : has
  PARTNERSHIP ||--o| WORKSPACE : has
  PARTNERSHIP ||--o{ OUTREACH_ACTIVITY : relates
  PARTNERSHIP ||--o{ FOLLOW_UP : relates
  ORGANISATION ||--o{ OUTREACH_ACTIVITY : relates
  ORGANISATION ||--o{ FOLLOW_UP : relates
  OUTREACH_ACTIVITY ||--o{ FOLLOW_UP : spawns
  USER ||--o{ OUTREACH_ACTIVITY : records
  USER ||--o{ FOLLOW_UP : creates
  USER ||--o{ FOLLOW_UP : assigned
  WORKSPACE ||--o{ WORKSPACE_MEMBER : has
  USER ||--o{ WORKSPACE_MEMBER : joins
  WORKSPACE ||--o{ WORKSPACE_INVITATION : issues
  USER ||--o{ WORKSPACE_INVITATION : invited
  USER ||--o{ WORKSPACE_INVITATION : creates
  WORKSPACE ||--o{ WORKSPACE_ACTIVITY : logs
  WORKSPACE ||--o{ WORKSPACE_DOCUMENT : links
  WORKSPACE ||--o{ WORKSPACE_DECISION : records
  WORKSPACE ||--o{ MILESTONE : tracks
  MILESTONE ||--o{ TASK : contains
  USER ||--o{ TASK : assigned
  ORGANISATION ||--o{ TASK : assigned
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_LOG : acts
```

## Notes
- `WorkspaceMember` role enum: `OWNER | ADMIN | MEMBER | VIEWER`; unique `(workspaceId, userId)`.
- `OrganisationMember` role enum: `OWNER | ADMIN | MEMBER`; unique `(organisationId, userId)`.
- `MutualValueCanvas` and `Workspace` are each one-to-zero-or-one per `Partnership` (unique `partnershipId`).
- `WorkspaceInvitation` stores `tokenHash` (unique SHA-256), never the raw token.
- Partnership, canvas, workspace and invitation cascades are scoped to their parent; user references use `Restrict` or `SetNull` to preserve audit/history.
