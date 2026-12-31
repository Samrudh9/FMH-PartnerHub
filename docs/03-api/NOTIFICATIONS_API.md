# Notifications API

Status: **IMPLEMENTED** (verified by `backend/tests/notifications.test.ts`). All routes require Bearer authentication and only operate on the caller's notifications (`404` for another user's notification).

Notifications are in-app only; no email/push delivery exists.

## Endpoints

### `GET /api/v1/notifications` — Authenticated
Query: `page`, `limit`, `unreadOnly=true|false`.
- Ordered newest first. Returns:
```json
{
  "items": [{ "id": "uuid", "type": "TASK_ASSIGNED", "title": "...", "message": "...", "data": {}, "readAt": null, "createdAt": "ISO" }],
  "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 },
  "unreadCount": 0
}
```
- `unreadCount` always counts all unread notifications for the caller (independent of `unreadOnly`).

### `POST /api/v1/notifications/read-all` — Authenticated
Marks all caller's unread notifications read. Success `200`: `{ updated: number }`.

### `PATCH /api/v1/notifications/:notificationId/read` — Authenticated owner
Idempotent. Success `200`: Notification DTO with `readAt` set. Other user's id returns `404`.

## Notification types emitted by current code
- `FOLLOW_UP_ASSIGNED` — follow-up created/updated with an assignee other than actor.
- `INVITATION_RECEIVED` — workspace invitation created for a registered user.
- `INVITATION_ACCEPTED` — recipient accepted; notifies inviter.
- `TASK_ASSIGNED` — task created/reassigned to another user.

## Evidence
- `backend/src/modules/notifications/{service,routes}.ts`
- Tests: `backend/tests/notifications.test.ts` (1 test)
