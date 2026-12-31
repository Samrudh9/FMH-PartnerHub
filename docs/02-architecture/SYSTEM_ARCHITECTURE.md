# System Architecture

## Architectural direction
**PROPOSED:** modular monolith with one deployable backend and clear business-module boundaries. This is appropriate for an early product and a small part-time team; it avoids distributed-system overhead while preserving separation.

## Logical flow
```mermaid
flowchart TD
  UI[React / Next.js Frontend] --> API[Versioned REST API]
  API --> MW[Authentication and Authorisation]
  MW --> MOD[Business Modules]
  MOD --> SVC[Services and Domain Rules]
  SVC --> ORM[Prisma ORM]
  ORM --> DB[(PostgreSQL)]
  MOD --> LOG[Structured Logs / Audit Events]
```

## Proposed modules
Auth, Users, Organisations, Partnerships, Outreach, Value Canvas, Workspaces, Invitations, Milestones, Tasks, Documents, Decisions, Notifications and Analytics.

## Boundaries
- Modules own their business rules and validation.
- Shared infrastructure is limited to cross-cutting concerns.
- Services coordinate database operations.
- Controllers translate HTTP requests/responses; they should not contain domain workflows.
- Avoid circular module dependencies.
- Use transactions for atomic multi-record workflows.

## Deployment shape
Initially one API service and one PostgreSQL database. Background jobs, object storage and email delivery may be added only when requirements justify them.

## Actual-state audit
**NEEDS VERIFICATION:** repository framework, deployment topology, current modules, runtime versions and existing infrastructure.
