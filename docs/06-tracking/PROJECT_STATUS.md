# Project Status

Last reviewed: 2026-12-31 after full backend domain implementation and verification.

## Overall
**PARTIALLY IMPLEMENTED (backend core complete for the documented scope)** — all seven product modules have implemented backend APIs, schema/migrations, authorisation, audit/activity where relevant, and integration tests. The frontend, deployment/CI, outbound email, file uploads and auth recovery flows remain **NOT STARTED**.

**IMPLEMENTED** means verified in code and by executed tests; it does not mean production-ready. Unresolved product questions and known gaps are listed in `KNOWN_ISSUES.md`.

## Module status
| Area | Status | Evidence |
|---|---|---|
| Backend foundation | IMPLEMENTED | `backend/src/app.ts`, `server.ts`, `config/env.ts`, middleware, `tests/health.test.ts`; typecheck/build/health smoke pass |
| Database schema & migrations | IMPLEMENTED | `backend/prisma/schema.prisma`, migrations `20261231101811_init` + `20261231103815_domain_modules` |
| Authentication | PARTIALLY IMPLEMENTED | `backend/src/modules/auth`, `src/middleware/auth.ts`, `tests/auth.test.ts`; password reset/email verification/MFA pending |
| Organisations & directory | IMPLEMENTED | profile CRUD, authenticated directory search/filter, member add/role/remove with audit; `tests/organisations.test.ts`, `tests/organisations-members.test.ts`; ownership transfer NOT IMPLEMENTED |
| Partnerships | IMPLEMENTED | `backend/src/modules/partnerships`, `tests/partnerships.test.ts`; stage transitions/history/audit. Transition matrix not restricted |
| Outreach & follow-ups | IMPLEMENTED | `backend/src/modules/outreach`, `tests/outreach.test.ts`; manual logging only, no message delivery |
| Mutual Value Canvas | IMPLEMENTED | `backend/src/modules/value-canvas`, `tests/value-canvas.test.ts`; JSON arrays validated |
| Workspace & membership | IMPLEMENTED | `backend/src/modules/workspaces`, `tests/workspaces.test.ts`; activity log, role enforcement, archival |
| Invitations | IMPLEMENTED | `backend/src/modules/invitations`, `tests/invitations.test.ts`; hashed single-use tokens, atomic acceptance, expiry/revocation/archived/concurrent tests; no email delivery |
| Milestones & tasks | IMPLEMENTED | `backend/src/modules/milestones`, `tests/milestones.test.ts`; assignment validation, overdue flag, notifications |
| Collaboration (docs/decisions) | IMPLEMENTED | `backend/src/modules/collaboration`, `tests/collaboration.test.ts`; documents are external URL references |
| Notifications | IMPLEMENTED | `backend/src/modules/notifications`, `tests/notifications.test.ts`; in-app only |
| Analytics | IMPLEMENTED | `backend/src/modules/analytics`, `tests/analytics.test.ts`; scoped formulas documented in `docs/03-api/ANALYTICS_API.md` |
| Security tests | IMPLEMENTED | Cross-tenant/organisation/workspace isolation, role/viewer restrictions, invitation abuse and concurrency tests across `backend/tests/*.test.ts` |
| OpenAPI / frontend integration | NOT STARTED | Backend contracts documented in `docs/03-api/`; no OpenAPI file; `frontend/` empty |
| Deployment / CI | NOT STARTED | No CI, container or deployment configuration |

## Verification run (2026-12-31)
- `npm run typecheck` — passed (Prisma generate + `tsc --noEmit`).
- `npm run build` — passed (`tsc -p tsconfig.build.json`).
- `npm test` — 13 test files, 43 tests passed against `fmh_partnerhub_test` (PostgreSQL 17 Docker, migrations deployed by test global setup).
- Built server smoke test — `node dist/server.js` on port 4137: `/health/live` and `/health/ready` returned 200 `{ success: true, data: { status: "ok" } }`; unauthenticated `GET /api/v1/partnerships` returned `401 UNAUTHENTICATED` (route mounted).
- `npm audit` — high advisories remain in Prisma CLI dev tooling (`effect`, `mysql2` via `prisma@7.10.1`); runtime dependencies upgraded to remove known runtime advisories. Tracked in `KNOWN_ISSUES.md` as `[DEP-001]`.

## Update policy
Change status only after inspecting implementation and running relevant verification. Add links to files, tests, PRs or logs as evidence.
