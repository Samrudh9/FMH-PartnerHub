# Testing Strategy

## Test layers
- Unit: pure business rules and service logic.
- Integration: services against a disposable test database.
- API: HTTP request, validation, auth and response behaviour.
- Security: tenant isolation, IDOR, privilege escalation, invitation abuse.
- End-to-end: complete user workflows across frontend/backend when available.

## Critical scenarios
1. User cannot access another organisation's private records.
2. Organisation admin status does not automatically grant external workspace access.
3. Non-member cannot read or mutate workspace resources.
4. Invitation token is single-use or lifecycle-constrained as designed.
5. Expired/revoked invitation cannot create membership.
6. Recipient/organisation mismatch is rejected.
7. Concurrent invitation acceptance does not create duplicate membership.
8. Stage transitions and audit history are consistent.
9. Analytics respect caller scope.
10. Passwords/tokens/secrets are absent from responses and logs.

## Test data
Use isolated test databases and deterministic factories/fixtures. Never point tests at production. Avoid relying on shared developer data.

## Completion
Record exact commands, environment and results. A test is not passed until it ran successfully.
