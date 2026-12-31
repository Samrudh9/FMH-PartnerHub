# Frontend Architecture

Status: **NEEDS VERIFICATION**. Inspect the actual frontend before documenting framework, routing, state management or component paths.

## Responsibilities
- Render pages and components.
- Collect and locally validate user input for usability.
- Call the backend through a shared API client.
- Present loading, empty, success and error states.
- Maintain authenticated session state using the approved secure strategy.
- Never make frontend state the authority for permissions.

## Recommended boundaries
- Page/route components compose feature components.
- Feature components use typed API functions/hooks.
- Shared API client handles base URL, credentials/token attachment, parsing and common errors.
- DTO types should derive from or be checked against the API contract.
- Avoid duplicating business rules in the frontend.

## Required audit
Record actual routes, components, API client, state management, form library, validation and test setup in the integration mapping.
