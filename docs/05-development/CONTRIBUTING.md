# Contributing

## Before work
- Read root and module `AGENTS.md`.
- Read relevant product, architecture and integration docs.
- Check `git status`.
- Identify acceptance criteria and dependencies.

## During work
- Keep changes scoped.
- Preserve existing user changes.
- Validate all external input.
- Add tests for behaviour and permissions.
- Update API/database/integration docs with contract changes.
- Do not add secrets.

## Before submitting
- Run formatter/linter if configured.
- Run typecheck and build.
- Run relevant tests.
- Review migrations.
- Check tenant and workspace access controls.
- Update implementation tracker and changelog.
- Report commands and actual results.

## Team coordination
Backend developer owns backend implementation and contracts. Frontend developer consumes agreed contracts. Integration/DevOps developer coordinates integration, testing and deployment. Product lead confirms requirements and business rules. Confirm actual assignments with the team.
