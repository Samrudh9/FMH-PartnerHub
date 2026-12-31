# Coding Standards

## General
- Follow existing repository conventions unless they are unsafe or inconsistent.
- Use strict TypeScript where the project uses TypeScript.
- Prefer explicit types and DTOs at module boundaries.
- Keep functions focused and naming domain-oriented.
- Avoid `any`; validate unknown external data.
- Do not suppress type errors without a documented reason.

## Backend
- Routes define HTTP wiring.
- Controllers handle transport concerns.
- Services enforce business rules and coordinate transactions.
- Validators parse params/query/body.
- Repositories/data-access abstractions should be introduced only when they add value.
- Never expose raw ORM records by default.
- Centralise error translation and logging.

## Database
- Use migrations.
- Add indexes based on access patterns.
- Define referential actions deliberately.
- Avoid N+1 queries and unbounded list endpoints.
- Scope tenant-owned queries by trusted membership.

## API
- Version routes.
- Use consistent response and error envelopes.
- Validate all input.
- Document status codes and permissions.
- Maintain backward compatibility or version breaking changes.

## Git
- Make focused changes.
- Preserve unrelated changes.
- Use descriptive commits.
- Never commit secrets, local databases or generated sensitive artifacts.
