# Architecture and Product Decision Log

Record decisions with date, status, rationale, alternatives and consequences.

| ID | Decision | Status | Notes |
|---|---|---|---|
| D-001 | Product direction is B2B business development and strategic partnerships | CONFIRMED | Project baseline |
| D-002 | External workspace access is invitation-based | CONFIRMED | Never grant access by URL/ID alone |
| D-003 | Development status is not started | SUPERSEDED | Baseline only; see `PROJECT_STATUS.md` |
| D-004 | Modular monolith | CONFIRMED IMPLEMENTED | Express modules under `backend/src/modules/` |
| D-005 | PostgreSQL + Prisma 7 (`@prisma/adapter-pg`) | CONFIRMED IMPLEMENTED | See `schema.prisma` and migrations |
| D-006 | Node.js + Express 5 + TypeScript strict + Zod 4 | CONFIRMED IMPLEMENTED | Verified in `backend/package.json` |
| D-007 | REST `/api/v1` + JWT access token + rotating refresh cookie | CONFIRMED IMPLEMENTED | Session checked in DB per request |
| D-008 | Partnership = owner org + optional single partner org; one workspace per partnership requiring both orgs | IMPLEMENTED ASSUMPTION | Pending product confirmation |
| D-009 | Workspace roles `OWNER/ADMIN/MEMBER/VIEWER`; viewer read-only except assigned task status | IMPLEMENTED ASSUMPTION | Pending product confirmation |
| D-010 | Invitations target registered email; SHA-256 token hash stored; raw token returned once; acceptance via `{ token }` | IMPLEMENTED ASSUMPTION | No email delivery integration |
| D-011 | Organisation member management adds existing registered users only; owner immutable | IMPLEMENTED ASSUMPTION | Ownership transfer pending |
| D-012 | Documents are external http/https URL references | IMPLEMENTED ASSUMPTION | No file storage |
| D-013 | Notifications are in-app only | IMPLEMENTED | No email/SMS |

## Open decisions
- Partnership cardinality beyond two organisations and stage transition restrictions.
- Organisation discovery visibility/privacy (currently authenticated public-field directory).
- Workspace membership changes when users leave an organisation or partnership closes.
- File storage approach.
- Email verification/password reset provider.
- Audit log/workspace activity retention.
- Account deletion and data retention.
- Deployment provider and operational ownership.
