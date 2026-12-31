# Changelog

All notable project changes should be recorded here. Follow a simple date-based format; link PRs/issues when available.

## 2026-12-31
- Created initial FMH PartnerHub product, architecture, API, integration and tracking documentation baseline.
- Built backend foundation: Express 5 + TypeScript + Prisma 7 (PostgreSQL adapter), env validation, logging, Helmet, CORS, rate limiting, error envelope, health/readiness, graceful shutdown.
- Added initial migration with User, RefreshSession, Organisation, OrganisationMember.
- Implemented auth: register, login, rotating refresh sessions with reuse detection, logout, user profile GET/PATCH.
- Implemented organisation slice: create with owner membership, scoped list/get, owner/admin update, scoped member list.
- Expanded organisation module: authenticated directory search/filter, add existing users as members, role changes, member removal/self-leave, audit records.
- Added full domain schema/migration `20261231103815_domain_modules`: partnerships/stage history, outreach/follow-ups, Mutual Value Canvas, workspace/members/invitations/activity, milestones/tasks, documents/decisions, notifications, audit log.
- Implemented partnerships (create/list/get/update/stage transitions/history), outreach and follow-ups (with assignment notifications), Mutual Value Canvas, workspaces/members/activity, invitation lifecycle with atomic hashed-token acceptance, milestones/tasks, collaboration documents/decisions, in-app notifications, and scoped analytics with documented formulas.
- Added integration/security tests across 13 files (43 tests) covering cross-tenant/workspace isolation, role permissions, viewer restrictions, invitation expiry/revocation/archived workspace/concurrent acceptance, validation and analytics.
- Updated API, architecture, integration and tracking documentation with implemented contracts, assumptions and remaining gaps.

## Baseline (pre-implementation)
- All technical implementation claims were proposed or needed verification until the 2026-12-31 repository inspection/build.
