# Practice Desk — Database Design

## 1. Overview

Practice Desk uses PostgreSQL as its primary relational database.

The database stores authentication data, firm memberships, client workspaces, document metadata, background processing jobs, audit records and cached AI responses.

PostgreSQL Row-Level Security (RLS) provides an additional tenant isolation layer.

## 2. Entity Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ FIRM_MEMBERSHIPS : has
    FIRMS ||--o{ FIRM_MEMBERSHIPS : contains
    FIRMS ||--o{ CLIENT_WORKSPACES : owns
    USERS ||--o{ CLIENT_ASSIGNMENTS : receives
    CLIENT_WORKSPACES ||--o{ CLIENT_ASSIGNMENTS : has
    USERS ||--o{ USER_SESSIONS : owns
    FIRMS ||--o{ DOCUMENTS : owns
    CLIENT_WORKSPACES ||--o{ DOCUMENTS : contains
    DOCUMENTS ||--o{ JOBS : generates
    FIRMS ||--o{ ASSISTANT_QUERY_CACHE : scopes
    CLIENT_WORKSPACES ||--o{ ASSISTANT_QUERY_CACHE : scopes
    FIRMS ||--o{ AUDIT_LOGS : records
```

## 3. Core Tables

### 3.1 users

Stores registered platform users.

| Column | Purpose |
|---|---|
| id | Primary key (UUID) |
| email | User email |
| password_hash | Securely hashed password |
| name | User's display name |

A unique case-insensitive email index prevents duplicate accounts with different email casing.

### 3.2 firms

Represents an accounting practice and the top-level tenant.

| Column | Purpose |
|---|---|
| id | Primary key (UUID) |
| name | Firm name |
| created_at | Creation timestamp |

### 3.3 firm_memberships

Connects users to firms and defines their firm-level role.

| Column | Purpose |
|---|---|
| firm_id | Reference to firm |
| user_id | Reference to user |
| role | Membership role |

A unique constraint on `(firm_id, user_id)` prevents duplicate membership records.

### 3.4 client_workspaces

Represents an individual client environment belonging to a firm.

| Column | Purpose |
|---|---|
| id | Primary key (UUID) |
| firm_id | Owning firm |
| name | Client workspace name |
| created_at | Creation timestamp |

The composite firm and workspace relationship supports tenant-safe foreign keys.

### 3.5 client_assignments

Maps firm members to client workspaces they can access.

| Column | Purpose |
|---|---|
| firm_id | Owning firm |
| client_workspace_id | Assigned client |
| user_id | Assigned member |

Assignments are validated against firm membership and client ownership.

### 3.6 user_sessions

Stores authenticated session records.

| Column | Purpose |
|---|---|
| id | Primary key |
| user_id | Session owner |
| active_firm_id | Active firm |
| active_client_id | Active client, when selected |
| token_hash | Hash of opaque session token |
| expires_at | Session expiration |
| revoked_at | Revocation timestamp |

Session tokens are not stored as plaintext.

### 3.7 audit_logs

Records important application and security events.

| Column | Purpose |
|---|---|
| id | Primary key |
| firm_id | Associated firm, when available |
| actor_user_id | User performing the action |
| client_workspace_id | Associated client, when available |
| action | Event type |
| resource_type | Affected resource category |
| resource_id | Affected resource identifier |
| metadata_json | Additional event metadata |
| created_at | Event timestamp |

### 3.8 documents

Stores document metadata and extracted information.

| Column | Purpose |
|---|---|
| id | Primary key (UUID) |
| firm_id | Owning firm |
| client_workspace_id | Owning client |
| uploaded_by | Uploading user |
| original_filename | Original filename |
| storage_key | Stored file identifier |
| content_type | MIME type |
| file_size | File size in bytes |
| sha256 | Content checksum |
| status | Processing status |
| page_count | Extracted page count |
| extracted_data | Structured extraction and page data (JSONB) |
| error_message | Processing error, if any |
| created_at | Upload timestamp |
| updated_at | Last update timestamp |
| processed_at | Processing completion timestamp |

Document records are scoped to a firm and client workspace.

### 3.9 jobs

Stores persistent background processing tasks.

| Column | Purpose |
|---|---|
| id | Primary key |
| firm_id | Owning firm |
| client_workspace_id | Associated client |
| document_id | Associated document |
| created_by | Job creator |
| type | Job type |
| status | Queued, processing, completed or failed |
| payload | Job parameters |
| attempts | Number of attempts |
| max_attempts | Retry limit |
| available_at | Earliest eligible execution time |
| locked_at | Claim timestamp |
| locked_by | Worker identifier |
| last_error | Last failure details |
| created_at | Job creation timestamp |
| updated_at | Last update timestamp |

Job claims and recovery are managed through PostgreSQL-backed processing functions.

### 3.10 assistant_query_cache

Stores reusable AI answers and their evidence.

| Column | Purpose |
|---|---|
| id | Primary key |
| firm_id | Owning firm |
| client_workspace_id | Owning client |
| question_hash | Hash of normalized question |
| document_fingerprint | Hash representing current document state |
| answer | Generated answer |
| citations | Citation records (JSONB) |
| model | AI model identifier |
| created_at | Cache creation timestamp |

A unique constraint on:

`(firm_id, client_workspace_id, question_hash, document_fingerprint)`

prevents duplicate cache entries for the same tenant, question and document state.

## 4. Relationships and Integrity

The schema uses:

- UUID primary keys.
- Foreign key constraints.
- Composite tenant-aware foreign keys where configured.
- Unique constraints for membership and cache identity.
- Indexes for common tenant-scoped lookups.
- JSONB for flexible extraction and citation payloads.

These constraints help prevent records from being associated with unrelated firms or client workspaces.

## 5. Indexing Strategy

Indexes support:

- User email lookup.
- Membership lookup by user and firm.
- Client workspace lookup by firm.
- Assignment lookup by user and firm.
- Session lookup by user and token hash.
- Document lookup by firm and client.
- Job lookup by processing status and availability.
- Cache lookup by firm, client, question hash and fingerprint.
- Audit event lookup by firm and creation time.

## 6. Row-Level Security

The application uses a restricted PostgreSQL role named `practice_desk_app`.

Tenant context is established using transaction-local settings, including:

- `app.current_firm_id`
- `app.current_user_id`
- `app.current_client_id`

RLS is enabled and forced on configured tenant-sensitive tables.

Policies restrict records according to the active transaction context. Application-level authorization remains mandatory; RLS is an additional database security layer.

## 7. Data Lifecycle

### Document lifecycle

1. Original file is stored.
2. Document metadata is inserted.
3. A processing job is created.
4. Extraction results are persisted.
5. Document status is updated.
6. Ready documents become eligible for retrieval.

### Cache lifecycle

1. Normalize the question and generate its hash.
2. Compute the document fingerprint.
3. Look up the tenant-scoped cache entry.
4. Reuse a matching answer or generate a fresh one.
5. Persist the answer and citations.

A changed document state produces a different fingerprint and therefore does not match the previous cache key.

## 8. Prototype Scope and Future Schema Evolution

The current prototype persists page-level text and structured extraction data in the document's JSONB extraction payload.

The following entities from the broader proposed architecture are future extensions, not claims about existing prototype tables:

- Dedicated extraction runs.
- Separate page and field tables.
- Dedicated line-item and table-row tables.
- Search chunks and vector embeddings.
- Persistent chat threads and messages.
- Dedicated citation records.

These could be introduced as the system evolves toward larger document collections and more advanced retrieval.

---
**Project:** Practice Desk
**Document:** Database Design
**Database:** PostgreSQL
**Status:** Prototype schema with documented future extensions
