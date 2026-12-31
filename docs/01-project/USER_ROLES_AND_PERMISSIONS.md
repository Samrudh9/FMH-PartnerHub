# User Roles and Permissions

Status: **IMPLEMENTED** permission matrix below is enforced server-side (with assumptions noted). Product-owner review still recommended.

## Organisation roles
| Role | Implemented capabilities |
|---|---|
| Owner | Update organisation; add existing users as `MEMBER`/`ADMIN`; change non-owner roles (including promoting admins); remove non-owner members; create/update/transition partnerships involving the organisation |
| Admin | Update organisation; add existing users as `MEMBER`/`ADMIN`; change member roles except promoting others to admin or changing other admins; remove members/viewers but not owners/other admins; create/update/transition partnerships involving the organisation |
| Member | Read organisation/profile/members; create outreach/follow-ups within scope; read and edit partnerships' value canvas; create partnerships for the organisation; remove self from organisation |

Owner cannot be removed or changed here; ownership transfer is not implemented.

## Workspace roles (independent of organisation roles)
| Role | Implemented capabilities |
|---|---|
| Owner | All admin actions plus manage owners/admins and grant `OWNER` role; cannot demote/remove last owner |
| Admin | Update workspace settings/status; manage non-owner members and roles; invite/revoke invitations; create/edit/delete documents, decisions, milestones, tasks |
| Member | Read workspace; create/edit/delete documents/decisions/milestones/tasks; task assignment; remove self |
| Viewer | Read workspace, members, activity, documents, decisions, milestones/tasks, analytics; can update status only on tasks explicitly assigned to them |
| Non-member | No access (`404`); knowing workspace/invitation IDs grants nothing |

Workspace owner/admin status requires an actual `WorkspaceMember` row; organisation owner/admin status does not grant workspace access.

## Resource-scoped rules
- Partnerships: participants read; participating org owner/admin writes/stage-transitions.
- Outreach: participants create/list; creator or participating org owner/admin edits; assignee/creator/manager updates follow-ups.
- Value canvas: any participating organisation member may create/edit.
- Invitations: workspace owner/admin creates/revokes; intended registered recipient accepts/rejects; creator can revoke.
- Tasks: workspace editors update all fields; non-editor assignee may only update status.

## Design principles enforced
- Identity and permissions checked on every protected request from database state, not JWT role claims.
- Workspace membership checked independently from organisation membership.
- Resource-level checks on nested records (milestone, task, document, decision, follow-up, invitation).
- Deny by default; concealed resources return `404`, visible but unauthorised actions return `403`.
