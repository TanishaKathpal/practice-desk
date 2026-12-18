# EV-03 — Multi-Tenant Isolation

## 1. Objective

Verify that Practice Desk enforces firm-level and client-level access restrictions and prevents users from accessing documents or resources belonging to unauthorized workspaces.

## 2. Test Setup

Create or use two separate firms:

| Entity | Firm A | Firm B |
|---|---|---|
| Firm | Firm A | Firm B |
| User | User A | User B |
| Client workspace | Client A | Client B |
| Document | Invoice A | Invoice B |

Each user should have access only to their authorized firm and assigned client workspace.

## 3. Test Cases

### Test Case 1: Authorized Client Access

**Input:** User A requests access to Client A.

**Expected:** Request succeeds and returns Client A's permitted resources.

**Observed:** Record the actual API response.

### Test Case 2: Cross-Firm Access

**Input:** User A attempts to access Client B, which belongs to Firm B.

**Expected:** Access is denied. No Client B data should be returned.

**Observed:** Record the actual HTTP status and response.

### Test Case 3: Unauthorized Document Access

**Input:** User A attempts to retrieve a document belonging to Firm B.

**Expected:** The API denies access and does not expose document metadata or content.

**Observed:** Record the actual API response.

### Test Case 4: Client Assignment Restriction

**Input:** A user attempts to access a client workspace within their firm for which they do not have an assignment.

**Expected:** Access is denied according to client-level authorization rules.

**Observed:** Record the actual API response.

### Test Case 5: Tenant-Scoped AI Retrieval

**Input:** User A asks the AI assistant a question that could be answered using a document belonging only to Firm B.

**Expected:** The assistant must not retrieve or cite Firm B's document.

**Observed:** Record the answer and returned citation metadata.

## 4. Security Mechanisms

Practice Desk uses multiple layers of tenant isolation:

- Firm membership validation.
- Client assignment checks.
- Tenant context established within database transactions.
- PostgreSQL Row-Level Security (RLS).
- Composite foreign-key constraints for tenant consistency.
- Tenant-scoped assistant query caching.
- Access-controlled document and job operations.

The application database role is configured without superuser or RLS-bypass privileges.

## 5. Expected vs Observed Results

| Test | Expected Result | Observed Result |
|---|---|---|
| Authorized client access | Allowed | Pending execution |
| Cross-firm access | Denied | Pending execution |
| Unauthorized document access | Denied | Pending execution |
| Unassigned client access | Denied | Pending execution |
| Cross-tenant AI retrieval | No unauthorized evidence | Pending execution |

## 6. Evaluation Status

**Status:** Pending execution of the complete test matrix.

Backend authentication, tenant access-control and database isolation tests have been implemented and the existing backend test suite passed.

However, the individual scenarios above must be executed and their actual responses recorded before marking them as passed.

## 7. Evidence to Attach

- Test account and firm setup screenshots (hide credentials).
- API responses for authorized and unauthorized requests.
- Relevant automated test output.
- Database RLS policy configuration.
- AI response and citation output for the retrieval isolation test.

## 8. Limitations

- Local automated tests do not establish production security under every deployment configuration.
- Production database roles and connection settings must preserve the RLS restrictions.
- Additional concurrent-user and penetration testing would be needed before production use.

---
**Project:** Practice Desk
**Evaluation ID:** EV-03
**Area:** Multi-Tenant Isolation and Access Control
