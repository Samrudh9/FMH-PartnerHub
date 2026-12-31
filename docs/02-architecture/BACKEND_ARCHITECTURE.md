# Backend Architecture

Status: **IMPLEMENTED** as a modular monolith under `backend/`.

## Stack (verified)
Node.js (developed on 26, `@types/node` 24 target), Express 5.1, TypeScript strict + NodeNext, PostgreSQL 17, Prisma 7.10.1 with `@prisma/adapter-pg`, Zod 4, JWT (`jsonwebtoken`), Vitest + Supertest.

## Module layout (actual)
```text
backend/src/
  config/            validated environment
  lib/               prisma, errors, response, tokens, password, validate, pagination, access (authz/audit/activity/notification helpers)
  middleware/        auth, rate limit, error handler
  modules/
    auth/            register/login/refresh/logout
    users/           current profile
    organisations/   profile, directory search, member management
    partnerships/    pipeline, stage transitions/history
    outreach/        outreach activities + follow-ups (two routers)
    value-canvas/    Mutual Value Canvas
    workspaces/      workspace, members, activity
    invitations/     invitation create/list/accept/reject/revoke
    milestones/      milestones + tasks
    collaboration/   documents + decisions
    notifications/   in-app notifications
    analytics/       scoped metrics
    health/          live/ready
  app.ts             router wiring
  server.ts          startup + graceful shutdown
```

Routes are thin controllers that validate input with Zod, call services, and send the shared envelope. Business rules, transactions, audit/activity/notification writes live in services; shared authorisation guards live in `src/lib/access.ts`. Each module folder contains `schemas.ts`, `service.ts` and `routes.ts` (partnerships also has `dto.ts`).

## Request lifecycle
1. Helmet/CORS/request-id/logging/body-limit/cookie middleware.
2. Route-level `requireAuth` verifies JWT + backing session.
3. Params/query/body parsed by `parseInput` (strict Zod).
4. Service resolves access from DB (`assertOrganisationMember`, `assertPartnershipAccess`, `assertWorkspaceAccess`, role checks).
5. Transactional Prisma writes plus audit/activity records and notifications where applicable.
6. Response `{ success, message, data }` or central error handler envelope.

## Reliability
Graceful shutdown, structured pino logs with redaction, `/health/live`, `/health/ready` (DB `SELECT 1`), bounded DB pool via `pg` adapter config, `100kb` JSON limit.

## Testing
Vitest + Supertest integration tests against a dedicated PostgreSQL test database (`tests/global-setup.ts` runs `prisma migrate deploy`; `tests/helpers.ts` resets tables between tests). See `docs/06-tracking/PROJECT_STATUS.md` for current counts and results.
