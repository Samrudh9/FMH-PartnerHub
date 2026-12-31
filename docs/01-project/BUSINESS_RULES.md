# Business Rules

Status: backend assumptions are **IMPLEMENTED** where noted below; items marked OPEN still require product confirmation.

1. A user may belong to multiple organisations.
2. Organisation membership and workspace membership are separate relationships.
3. A partnership has one owner organisation and at most one optional partner organisation. A workspace requires both owner and partner organisations. (Implemented assumption; more than two organisations is OPEN.)
4. Partnership stage transitions record actor, timestamp and optional note. Any stage transition is currently permitted; a restricted transition matrix is OPEN.
5. External workspace access is invitation-based.
6. Workspace IDs and URLs are identifiers, not access credentials.
7. Invitation acceptance validates token hash, intended recipient, pending state, expiry, revocation and workspace `ACTIVE` state atomically before creating membership. Invitations target registered users by email; unregistered emails cannot accept until a matching user registers.
8. Invitation acceptance grants only the invitation's workspace role, never organisation permissions.
9. Workspace resources are visible only to workspace members. Organisation roles do not grant workspace access.
10. Workspace roles: `OWNER`/`ADMIN` manage settings, members and invitations; `OWNER`/`ADMIN`/`MEMBER` edit content; `VIEWER` is read-only. Only owners manage owners/admins; the last owner cannot be demoted or removed.
11. Milestone/task responsibility is explicit: tasks may carry an assignee user (must be a workspace member) and/or assigned organisation (must be a partnership participant). Assignees may update their task status even if their workspace role is viewer.
12. Analytics derive from persisted records using documented formulas (`docs/03-api/ANALYTICS_API.md`); empty datasets return zero counts/rates.
13. Outreach entries are manually recorded; no email/SMS delivery integration exists. Invitation tokens are returned once via API, not emailed.
14. Workspace archival makes workspace content/settings read-only and blocks invitation acceptance/creation; owners/admins can reactivate. Retention/deletion policies remain OPEN.
15. Sensitive actions write `AuditLog` entries; workspace-scoped actions also write `WorkspaceActivity`.
16. Organisation member management adds existing registered users by email; admins cannot promote other users to admin; owner cannot be removed or changed in this slice. Ownership transfer remains OPEN.

## Decisions still open
- Can a partnership have more than two organisations?
- Should a stage transition matrix restrict allowed moves (e.g., cannot leave `ARCHIVED` or `CLOSED_LOST`)?
- Can a workspace be created before the partner organisation accepts the partnership?
- Should workspace membership react automatically when a user leaves a participating organisation?
- Are documents external links only or should file uploads be added?
- Policy for deleting users/organisations and audit/workspace retention.
- Whether directory visibility should be opt-in per organisation.
