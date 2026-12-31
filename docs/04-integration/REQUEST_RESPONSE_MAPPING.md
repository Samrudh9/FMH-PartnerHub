# Request and Response Mapping

## Contract status
All implemented endpoints use the shared envelope documented in `docs/03-api/API_CONTRACT.md`. Exact per-module request/response DTOs, validation, errors and permissions are in `docs/03-api/*.md` and module `schemas.ts` files. Frontend consumption is NOT IMPLEMENTED.

### Example: create organisation (implemented)
Request:
```json
{
  "name": "Example Technology Services",
  "website": "https://example.com",
  "industry": "IT Services"
}
```

Success response (`201`):
```json
{
  "success": true,
  "message": "Organisation created",
  "data": {
    "id": "uuid",
    "name": "Example Technology Services",
    "description": null,
    "website": "https://example.com",
    "industry": "IT Services",
    "createdAt": "2026-12-31T00:00:00.000Z",
    "updatedAt": "2026-12-31T00:00:00.000Z",
    "role": "OWNER"
  }
}
```

Validation error (`422`):
```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [{ "field": "website", "message": "Website must be an http or https URL" }]
}
```

## Per-endpoint record
Every module doc records method/path, request schema, required/optional/nullable fields, response DTO shape, error codes/statuses, permission rules, source files and tests. OpenAPI generation remains TODO.
