# Authentication Integration

Status: **PROPOSED / NEEDS VERIFICATION**.

## Frontend responsibilities
- Use the shared API client.
- Do not store long-lived refresh secrets in localStorage.
- Handle 401 responses and session expiry predictably.
- Avoid repeated refresh loops.
- Clear authenticated state after logout/revocation.
- Never treat a locally stored role as authoritative.

## Backend responsibilities
- Authenticate every protected request.
- Validate access token and session state as required.
- Resolve current organisation/workspace memberships.
- Enforce permissions on each resource.
- Rotate and revoke refresh sessions if implemented.
- Apply CSRF protection if cookie-based refresh is used.

## Contract to agree
Document actual:
- Login request/response.
- Cookie or token transport.
- Refresh request/response.
- Logout behaviour.
- Expiration and retry behaviour.
- Password reset and verification flows.
- Error envelope.

## Security
The browser should not receive password hashes, raw refresh-token hashes, signing secrets or invitation secrets beyond the one-time delivery requirement.
