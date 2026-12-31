# Frontend–Backend Error Handling

## Implemented error envelope
```json
{
  "success": false,
  "code": "FORBIDDEN",
  "message": "Only organisation owners and admins can update the organisation",
  "details": []
}
```
`details` is included only for `VALIDATION_ERROR` and contains safe `{ field, message }` entries. Unexpected errors return `500 INTERNAL_ERROR` with a generic message; stack traces are never sent to clients.

## Error mapping
| HTTP | Code examples | Frontend behaviour (when built) |
|---|---|---|
| 401 | `UNAUTHENTICATED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN` | Attempt approved refresh flow or redirect to login |
| 403 | `FORBIDDEN`, `INVALID_INVITATION_TOKEN`, `INVITATION_RECIPIENT_MISMATCH` | Show permission/mismatch message; do not retry automatically |
| 404 | `NOT_FOUND` | Show unavailable/not-found state; do not reveal concealed resource existence |
| 409 | `CONFLICT` plus specific codes e.g. `ALREADY_MEMBER`, `INVITATION_EXISTS`, `INVITATION_NOT_PENDING`, `INVITATION_EXPIRED`, `WORKSPACE_ARCHIVED`, `CANVAS_EXISTS`, `STAGE_UNCHANGED`, `LAST_OWNER` | Explain duplicate/lifecycle conflict using code |
| 422 | `VALIDATION_ERROR` | Map `details[].field` errors to form fields |
| 429 | `RATE_LIMITED` | Show retry guidance and respect `Retry-After` |
| 500 | `INTERNAL_ERROR` | Show generic message; log request ID (`x-request-id`) |

## Rules
- Do not show raw server messages for unexpected 500s.
- Preserve safe field-level validation errors.
- Avoid infinite retries.
- Use a consistent API client error type.
- Do not leak whether a private resource exists: scoped resources return `404` to non-members.
