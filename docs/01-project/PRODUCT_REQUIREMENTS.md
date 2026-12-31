# Product Requirements

## Requirement status
The requirements below are an initial proposed baseline. Confirm details with the product lead and prospective users before treating them as final acceptance criteria.

## Actors
- Unauthenticated visitor
- Registered user
- Organisation owner/admin/member
- Workspace owner/admin/member/viewer
- Platform operator (only if an administrative role is explicitly designed)

## Functional requirements

### Organisation directory
- Create and maintain an organisation profile.
- Manage organisation memberships and roles.
- Search and filter discoverable organisation information.
- Keep private organisation data access-controlled.

### Partnership pipeline
- Create an opportunity between eligible organisations.
- Assign an internal owner.
- Track stage, notes and stage history.
- Filter and paginate opportunities.
- Close, pause or archive opportunities according to agreed rules.

### Outreach
- Record manually conducted calls, meetings, emails and other activities.
- Associate activity with an organisation or partnership.
- Create and manage follow-ups.
- Do not claim actual messages are sent unless a delivery integration exists.

### Mutual Value Canvas
- Record each party's contributions and expected benefits.
- Define shared objectives, resources, risks, dependencies and success criteria.
- Restrict access to authorised partnership participants.

### Joint Partnership Workspace
- Create a workspace associated with a partnership.
- Invite an external organisation or eligible recipient.
- Accept/reject/revoke/expire invitations.
- Manage workspace membership and roles separately from organisation membership.
- Share objectives, milestones, documents/references and decisions.
- Maintain relevant activity history.

### Milestones and tasks
- Create milestones and tasks.
- Assign responsible users and/or organisations.
- Set due dates and statuses.
- Track completion and overdue work.

### Analytics
- Calculate dashboard metrics from persisted records.
- Apply the caller's access scope.
- Define each metric and handle empty datasets.

## Non-functional requirements
- Tenant and workspace isolation.
- Secure authentication and server-side authorisation.
- Validated inputs and consistent errors.
- Database integrity and migrations.
- Testable modular architecture.
- Documented API contracts.
- Accessible loading, empty and error states in the UI.
- Observability without logging secrets.

## Acceptance criteria
Each requirement needs a testable scenario, permission rule and source of truth before implementation. Detailed module acceptance criteria are in the relevant API and integration docs.
