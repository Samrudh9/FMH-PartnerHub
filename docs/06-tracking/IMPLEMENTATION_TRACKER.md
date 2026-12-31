# Implementation Tracker

Use this table as the live task register. Add owner, issue/PR and evidence.

| ID | Workstream | Deliverable | Status | Dependencies | Evidence |
|---|---|---|---|---|---|
| BE-001 | Foundation | Existing backend audit and startup | IMPLEMENTED | Repository inspection | `backend/package.json`, `src/app.ts`, `src/server.ts`, `tests/health.test.ts`; typecheck/build/health smoke passed 2026-12-31 |
| BE-002 | Database | Approved ERD and Prisma schema | IMPLEMENTED | Product rules | `prisma/schema.prisma`; migrations `20261231101811_init`, `20261231103815_domain_modules`; all domain models/enums implemented |
| BE-003 | Auth | Registration/login/session lifecycle | PARTIALLY IMPLEMENTED | Database | `src/modules/auth`, `tests/auth.test.ts` (11 tests); password reset/email verification/MFA NOT IMPLEMENTED |
| BE-004 | Organisations | Profiles, directory and membership | IMPLEMENTED | Auth | `src/modules/organisations`, `tests/organisations.test.ts` (7), `tests/organisations-members.test.ts` (2); ownership transfer NOT IMPLEMENTED |
| BE-005 | Partnerships | Pipeline and stage history | IMPLEMENTED | Organisations | `src/modules/partnerships`, `tests/partnerships.test.ts` (4); stage transition matrix not restricted |
| BE-006 | Outreach | Activities and follow-ups | IMPLEMENTED | Partnerships | `src/modules/outreach`, `tests/outreach.test.ts` (3) |
| BE-007 | Value Canvas | Canvas and contributions | IMPLEMENTED | Partnerships | `src/modules/value-canvas`, `tests/value-canvas.test.ts` (2) |
| BE-008 | Workspace | Workspace membership and invitations | IMPLEMENTED | Auth, partnerships | `src/modules/workspaces`, `src/modules/invitations`, `tests/workspaces.test.ts` (3), `tests/invitations.test.ts` (3) |
| BE-009 | Commitments | Milestones and tasks | IMPLEMENTED | Workspace | `src/modules/milestones`, `tests/milestones.test.ts` (2) |
| BE-010 | Collaboration | Documents and decisions | IMPLEMENTED | Workspace | `src/modules/collaboration`, `tests/collaboration.test.ts` (2) |
| BE-011 | Notifications | In-app notifications | IMPLEMENTED | Core events | `src/modules/notifications`, `tests/notifications.test.ts` (1) |
| BE-012 | Analytics | Scoped dashboard metrics | IMPLEMENTED | Core modules | `src/modules/analytics`, `tests/analytics.test.ts` (2) |
| BE-013 | Integration | OpenAPI and frontend integration | IN PROGRESS | API contracts | Backend contracts documented in `docs/03-api/`; no OpenAPI spec or frontend yet |
| BE-014 | Quality | Security and end-to-end tests | PARTIALLY IMPLEMENTED | Implemented modules | 13 Vitest files / 43 tests passing incl. cross-tenant, invitation concurrency, viewer restrictions; no frontend/e2e/CI; Prisma CLI audit advisories open |
| BE-015 | Release | Deployment readiness | NOT STARTED | Quality gate | No CI/container/deployment config |

Allowed status values: NOT STARTED, IN PROGRESS, PARTIALLY IMPLEMENTED, IMPLEMENTED, BLOCKED, NEEDS VERIFICATION.
