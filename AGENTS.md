# FMH PartnerHub — Agent Instructions

## Mission
Build and maintain FMH PartnerHub, a B2B Strategic Partnership Management Platform. Product vision: **"Don't just manage business contacts. Manage the business you build together."**

## Product scope
The seven core modules are:
1. Organisation and Partner Directory
2. Partnership Pipeline
3. Outreach and Follow-up Management
4. Mutual Value Canvas
5. Joint Partnership Workspace
6. Milestone and Commitment Tracking
7. Partnership Performance and Analytics

The Joint Partnership Workspace is the main differentiator. External access is **invitation-based**.

## Confirmed project context
- Product direction: business development and strategic partnerships.
- External workspace access: invitation-based.
- Development status: partially implemented — backend foundation, auth/session lifecycle, all seven product module backends, migrations and integration tests are implemented and tested; frontend, deployment/CI, outbound email, file uploads and auth recovery flows are not started (see `docs/06-tracking/PROJECT_STATUS.md`).
- Preferred architecture: modular monolith.
- Proposed stack: Node.js, Express, TypeScript, PostgreSQL, Prisma, REST APIs, JWT.
- These are preferences, not proof that the repository already uses them. Inspect before asserting.

## Instructions for coding agents
1. Read this file and the relevant `docs/` files before changing a module.
2. Inspect the existing repository before creating, renaming, replacing, or deleting files.
3. Treat source code, migrations, tests and actual runtime behaviour as implementation evidence.
4. Distinguish `IMPLEMENTED`, `PARTIALLY IMPLEMENTED`, `PROPOSED`, `NOT IMPLEMENTED`, `NEEDS VERIFICATION`, and `BLOCKED`.
5. Never fabricate endpoints, schemas, test results, customer evidence, integrations or metrics.
6. Preserve unrelated user changes. Check Git status before major work.
7. Do not expose `.env` values, credentials, tokens, private keys or personal data.
8. Do not run destructive database commands or change production infrastructure without explicit approval.
9. Keep controllers thin; put business rules in services; validate all external input.
10. Enforce authentication, organisation isolation and workspace permissions on the server. Frontend checks are not security controls.
11. External workspace access must be granted through a validated invitation flow. Knowing an ID or URL never grants access.
12. Keep organisation membership separate from workspace membership and permissions.
13. Use transactions for multi-record operations that must succeed or fail atomically.
14. Add or update tests for changed behaviour. Never claim tests pass unless executed.
15. Update relevant API, database and integration docs whenever contracts or behaviour change.
16. Prefer a maintainable modular monolith over premature microservices or unnecessary infrastructure.
17. Do not install dependencies, deploy, send communications, or perform destructive operations unless authorised.
18. If a material product rule is unclear, record the question and ask before implementing a risky assumption.

## Repository-specific commands and paths
These are **NEEDS VERIFICATION** until discovered in the repository:
- Install: inspect package manager and lockfile.
- Development: inspect `package.json` scripts.
- Build/typecheck/test: inspect actual scripts.
- Backend source: inspect actual repository.
- Database schema/migrations: inspect actual Prisma configuration or other ORM.

## Definition of done
A change is done only when implementation, validation, permissions, tests, documentation and relevant integration mappings are checked. Report any remaining gaps explicitly.
