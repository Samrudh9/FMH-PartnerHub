# Backend Agent Instructions

Read root `../AGENTS.md` and relevant docs before coding.

## Scope
Backend modules, persistence, APIs, security, tests and backend documentation.

## Rules
- Inspect actual package scripts, framework and Prisma setup first.
- Preserve existing conventions unless a justified change is approved.
- Use strict input validation and explicit DTOs.
- Keep controllers thin and business rules in services.
- Enforce tenant scope and workspace membership on every protected resource.
- Organisation membership does not imply workspace membership.
- Invitation acceptance must validate intended recipient, token, expiry, revocation and workspace state atomically.
- Use migrations and review generated SQL.
- Never expose secrets or raw ORM records by default.
- Add tests for happy paths, invalid input, permissions and cross-tenant access.
- Update API and integration docs with every contract change.
- Do not claim a module is implemented until code and tests verify it.
