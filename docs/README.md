# Documentation Index

This documentation is the shared technical reference for FMH PartnerHub. It records product intent, architecture and the verified backend implementation as of 2026-12-31. Always check `06-tracking/PROJECT_STATUS.md`, source code, migrations and tests for implementation evidence.

## Reading order
1. `01-project/` — product scope, business rules, assumptions and permissions.
2. `02-architecture/` — system, backend, frontend, data, authentication and security design.
3. `03-api/` — API conventions and implemented module contracts (auth, organisations, partnerships, outreach, value canvas, workspaces, invitations, milestones, collaboration, notifications, analytics).
4. `04-integration/` — backend-to-frontend mapping and integration checks.
5. `05-development/` — workflow, coding, testing and deployment.
6. `06-tracking/` — status, decisions, known issues/open questions and changes.

## Status vocabulary
- **IMPLEMENTED** — verified in code and appropriate tests (backend scope unless stated).
- **PARTIALLY IMPLEMENTED** — some behaviour exists; gaps listed.
- **PROPOSED** — intended design, not implemented.
- **NOT IMPLEMENTED** — explicitly absent.
- **NEEDS VERIFICATION** — evidence has not yet been inspected.
- **BLOCKED** — cannot proceed until a dependency or decision is resolved.

## Maintenance
Update affected documents in the same change as implementation. Include source paths, endpoint names, schema fields and test references where available. Never invent actual paths or contracts.
