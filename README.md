# FMH PartnerHub

FMH PartnerHub is a B2B Strategic Partnership Management Platform for discovering partners, managing opportunities, planning mutual value, collaborating through shared workspaces and measuring partnership outcomes.

## Repository status
**PARTIALLY IMPLEMENTED.** The backend implements all seven product modules with PostgreSQL/Prisma migrations, server-side authorisation, audit/activity logging and integration tests (`backend/`). The frontend, deployment/CI, outbound email delivery, file uploads and password-reset/MFA flows are not started (`frontend/` is empty). See [`docs/06-tracking/PROJECT_STATUS.md`](docs/06-tracking/PROJECT_STATUS.md) for evidence and verification results.

## Start here
- Agent instructions: [`AGENTS.md`](AGENTS.md)
- Backend setup/commands: [`backend/README.md`](backend/README.md)
- Documentation index: [`docs/README.md`](docs/README.md)
- Product scope: [`docs/01-project/PROJECT_OVERVIEW.md`](docs/01-project/PROJECT_OVERVIEW.md)
- Architecture: [`docs/02-architecture/SYSTEM_ARCHITECTURE.md`](docs/02-architecture/SYSTEM_ARCHITECTURE.md)
- API contracts: [`docs/03-api/API_OVERVIEW.md`](docs/03-api/API_OVERVIEW.md)
- Integration map: [`docs/04-integration/FRONTEND_BACKEND_MAPPING.md`](docs/04-integration/FRONTEND_BACKEND_MAPPING.md)
- Status, known issues & open questions: [`docs/06-tracking/PROJECT_STATUS.md`](docs/06-tracking/PROJECT_STATUS.md), [`docs/06-tracking/KNOWN_ISSUES.md`](docs/06-tracking/KNOWN_ISSUES.md)

## Important
Backend APIs are implemented and tested; frontend and operational concerns are not. Known assumptions and unresolved product questions are listed in `docs/06-tracking/KNOWN_ISSUES.md`.
