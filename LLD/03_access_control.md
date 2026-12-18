# Practice Desk — Access Control and Authorization

## 1. Overview

Practice Desk implements layered access control using session authentication, firm membership validation, client workspace assignments and PostgreSQL Row-Level Security (RLS).

Authorization is enforced by the backend for every protected operation. Frontend navigation and visibility are not considered security boundaries.

## 2. Authentication Flow

The authentication process works as follows:

1. User submits login credentials.
2. Backend retrieves the corresponding user record.
3. Password is verified using Argon2id password hashing.
4. Backend creates an opaque session token.
5. Only the token hash is persisted in the database.
6. The raw token is issued through an HttpOnly session cookie.
7. Subsequent protected requests validate the session and its expiry.
8. Logout revokes the session.

### Session protections

- HttpOnly cookies prevent JavaScript access to the session token.
- SameSite cookie settings reduce cross-site request risks.
- Secure cookies should be enabled in production over HTTPS.
- Expired and revoked sessions are rejected.
- Disabled users cannot continue using protected sessions.

## 3. Authorization Hierarchy

```text
Authenticated User
       |
       v
Active Session
       |
       v
Firm Membership
       |
       v
Client Workspace Ownership
       |
       v
Client Assignment / Authorized Role
       |
       v
Protected Resource
```

A valid session alone does not grant access to every firm or client workspace.

## 4. Role-Based Access Model

The prototype uses firm memberships and client assignments to determine access.

| Role | Intended access |
|---|---|
| Owner | Firm administration and client management |
| Admin | Administrative operations permitted by policy |
| Accountant | Assigned client workspaces |
| Client | Restricted client-level access where supported |

The exact permissions for each operation must be enforced by backend dependencies and service-level checks.

A role label displayed in the frontend must never replace a server-side authorization decision.

## 5. Client Access Validation

Client-scoped APIs use a shared client access dependency.

The authorization process:

1. Validate the current session.
2. Resolve the authenticated user.
3. Load the active firm membership.
4. Verify the requested client belongs to the active firm.
5. Check the user's assignment or permitted administrative access.
6. Establish transaction-local tenant context.
7. Execute the requested operation.

If the user is not authorized, the request is rejected.

## 6. PostgreSQL Row-Level Security

RLS provides an additional database-level boundary.

The application uses the restricted role:

`practice_desk_app`

This role is configured without superuser or `BYPASSRLS` privileges.

Before tenant-sensitive database operations, the application sets transaction-local context:

```sql
SELECT set_config('app.current_firm_id', :firm_id, true);
SELECT set_config('app.current_user_id', :user_id, true);
SELECT set_config('app.current_client_id', :client_id, true);
```

The third argument `true` makes the setting transaction-local.

RLS policies compare the current context with the tenant identifiers stored in protected rows.

The application role does not bypass these policies.

## 7. Resource-Level Protection

The following operations must enforce client access:

| Resource | Required validation |
|---|---|
| Documents | Firm ownership and client assignment |
| Document details | Document belongs to requested client |
| Uploads | User can access destination client |
| Extraction results | Authorized document access |
| Review corrections | Authorized client and document |
| Background jobs | Tenant-scoped job processing |
| AI questions | Authorized client workspace |
| Retrieval results | Only eligible client documents |
| Cached answers | Matching firm and client scope |
| Citations | Access to the cited source document |

## 8. Audit Logging

Important security and application events are recorded in audit logs.

Examples include:

- Authentication events.
- Firm creation.
- Client workspace operations.
- Document upload.
- Document review corrections.
- Authorization denials.
- Other important administrative operations.

Audit records should not contain passwords, raw session tokens, API keys or unnecessary confidential document content.

## 9. Security Test Scenarios

| Test scenario | Expected outcome |
|---|---|
| Unauthenticated user requests protected endpoint | 401 Unauthorized |
| Expired session accesses protected endpoint | Rejected |
| Revoked session accesses protected endpoint | Rejected |
| User requests another firm's workspace | Denied |
| Unassigned accountant accesses a restricted client | Denied |
| Assigned accountant accesses permitted client | Allowed |
| User changes client ID in request | Access revalidated |
| User requests another client's document | Denied |
| User attempts cross-client cached answer access | Denied |

## 10. Threat Mitigation

| Threat | Mitigation |
|---|---|
| Session theft through JavaScript | HttpOnly cookie |
| Password disclosure | Argon2id password hashing |
| Cross-firm data access | Firm membership validation and RLS |
| Unauthorized client access | Client assignment checks |
| Missing tenant filter in a query | Database RLS policies |
| Cache leakage | Firm and client scoped cache keys |
| Sensitive information in logs | Restricted audit metadata |

## 11. Implementation Scope

The prototype includes session authentication, Argon2id password hashing, firm membership checks, client access dependencies, transaction-local tenant context and PostgreSQL RLS.

Production deployment should additionally validate HTTPS cookie configuration, CSRF protections, rate limiting, complete role-permission coverage and automated cross-tenant security tests.

---
**Project:** Practice Desk
**Document:** Access Control and Authorization
**Status:** Prototype security implementation and production considerations
