# Practice Desk — Multi-Tenant Architecture

## 1. Overview

Practice Desk follows a multi-tenant SaaS architecture in which each accounting firm operates as an independent tenant.

A firm can contain multiple users and client workspaces. Users can access only the client workspaces for which they have been authorized.

The design enforces isolation at both the application and database levels.

## 2. Tenant Hierarchy

The logical tenant hierarchy is:

```text
Practice Desk
    |
    +-- Firm A
    |     |
    |     +-- Owner / Admin
    |     +-- Accountant 1
    |     +-- Accountant 2
    |     |
    |     +-- Client Workspace A1
    |     |      +-- Documents
    |     |      +-- Processing Jobs
    |     |      +-- Extraction Results
    |     |      +-- Assistant Queries
    |     |
    |     +-- Client Workspace A2
    |            +-- Documents
    |            +-- Processing Jobs
    |
    +-- Firm B
          |
          +-- Owner / Admin
          +-- Client Workspace B1
                 +-- Documents
                 +-- Processing Jobs
```

## 3. Tenant Data Model

The principal entities are:

| Entity | Purpose |
|---|---|
| User | Authenticated platform user |
| Firm | Top-level accounting practice |
| Membership | User's relationship with a firm and assigned role |
| Client Workspace | Individual client environment owned by a firm |
| Assignment | Access relationship between a member and client workspace |
| Document | Uploaded file belonging to a firm and client |
| Job | Background processing task |
| Session | Authenticated user session |
| Audit Log | Security and important activity records |

Tenant-owned records carry firm and client identifiers where applicable.

Composite foreign keys help ensure that a client workspace and its associated records belong to the same firm.

## 4. Access Control Model

Access is determined by three factors:

1. Authenticated user identity.
2. Active firm membership and role.
3. Assignment to the requested client workspace.

The backend must validate these conditions for every protected client operation.

### Roles

| Role | Intended permissions |
|---|---|
| Owner | Full firm administration and client management |
| Admin | Manage firm members and client workspaces |
| Accountant | Access assigned client workspaces |
| Client User | Restricted access to their own client workspace when granted |

The exact role permissions must be enforced by backend authorization checks, not merely by frontend navigation visibility.

## 5. Application-Level Isolation

For every client-scoped request:

1. Validate the authenticated session.
2. Resolve the user's active firm membership.
3. Verify that the requested client belongs to that firm.
4. Verify the user's assignment or permitted administrative role.
5. Set transaction-local tenant context.
6. Execute the database operation within that context.

The frontend-supplied client ID is an identifier, not an authorization credential.

## 6. Database-Level Isolation

PostgreSQL Row-Level Security provides a second isolation boundary.

The prototype uses:

- RLS-enabled tenant tables.
- Forced Row-Level Security where configured.
- Transaction-local firm, user and client context.
- A restricted application database role.
- Tenant-aware policies that compare row ownership with the current transaction context.

This reduces the risk of accidental cross-tenant data access if an application query omits a tenant filter.

## 7. Protected Resources

Tenant and client authorization must apply to:

- Document uploads and downloads.
- Document metadata and processing status.
- Extracted fields and page transcriptions.
- Background job records and results.
- AI assistant questions and answers.
- Retrieval and search results.
- Cached answers.
- Citation and evidence access.
- Exports and audit records.

A user switching client workspaces must not retain the previous client's chat context or evidence.

## 8. Cache Isolation

Assistant query cache entries are scoped by:

- Firm ID.
- Client workspace ID.
- Normalized question hash.
- Document fingerprint.

A cached answer must never be returned across firms or client workspaces.

When document content or processing state changes, the fingerprint changes and the old cache entry is no longer selected for that document state.

## 9. Security Scenarios

| Scenario | Expected result |
|---|---|
| Firm A member accesses Firm B client | Denied |
| Unassigned accountant accesses another client in same firm | Denied unless authorized by role |
| Assigned accountant accesses assigned client | Allowed |
| User changes client ID in API request | Backend revalidates access |
| User requests another firm's document | Denied |
| User attempts to retrieve another client's cached answer | Denied |

## 10. Security and Audit Considerations

- Passwords are stored using secure password hashing.
- Session tokens are opaque and stored as hashes.
- Session cookies use HttpOnly and SameSite protections.
- Tenant-sensitive operations are authorized server-side.
- Important security events should be recorded in audit logs.
- Secrets must never be committed to source control.

## 11. Current Implementation and Validation

The prototype includes firm memberships, client workspaces, assignments, application-level client access checks and PostgreSQL Row-Level Security.

Cross-firm isolation and unassigned-member denial are mandatory validation scenarios. They should be demonstrated using independent user sessions and recorded in the evaluation evidence.

---
**Project:** Practice Desk
**Document:** Multi-Tenant Architecture
**Status:** Prototype security design and validation requirements
