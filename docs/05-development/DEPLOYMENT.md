# Deployment Guide

Status: **PROPOSED**. No hosting provider or production deployment is confirmed.

## Environments
- Development: local API and local/managed development database.
- Test: isolated database and test secrets.
- Production: managed secrets, TLS, managed PostgreSQL, backups and restricted access.

## Configuration
Maintain `.env.example` with variable names and safe placeholders only. Validate required variables at startup. Never commit real `.env`.

Candidate variables:
- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- `JWT_ACCESS_SECRET` or signing key configuration
- Refresh/session settings
- `FRONTEND_ORIGIN`
- Logging configuration

Choose exact names based on implementation.

## Release sequence
1. Review changes and tests.
2. Build application.
3. Back up production database.
4. Apply reviewed migrations using deployment-safe workflow.
5. Deploy application.
6. Verify readiness and key workflows.
7. Monitor logs and errors.
8. Keep rollback/restore plan.

## Operational requirements
- HTTPS.
- Managed secrets.
- Database backups and restore tests.
- Health and readiness checks.
- Graceful shutdown.
- Structured logs.
- Dependency/security updates.
- Least-privilege database credentials.

Do not deploy or modify production infrastructure without explicit approval.
