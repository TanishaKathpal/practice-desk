# Practice Desk — API Contracts

## 1. Overview

Practice Desk exposes REST APIs through a FastAPI backend.

All application endpoints use the `/api` prefix. The frontend communicates with the backend using JSON requests and responses, except document uploads, which use multipart form data.

Protected endpoints use cookie-based session authentication and server-side authorization.

## 2. Authentication APIs

Base path: `/api/auth`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Register a new user and practice |
| POST | `/api/auth/login` | Authenticate user and create session |
| POST | `/api/auth/logout` | Revoke current session |
| GET | `/api/auth/me` | Retrieve authenticated user information |

### Authentication behaviour

- Passwords are securely hashed before storage.
- Successful login establishes an authenticated session.
- Session cookies are HttpOnly.
- Protected requests validate the session.
- Expired, revoked or disabled-user sessions are rejected.

## 3. Firm APIs

Base path: `/api/firms`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/firms` | Create a firm |
| GET | `/api/firms` | List firms available to the authenticated user |

Firm-specific operations must validate active membership and appropriate permissions.

## 4. Client Workspace APIs

Base path: `/api/clients`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/clients` | List accessible client workspaces |
| POST | `/api/clients` | Create a client workspace |

Client operations require server-side validation of firm membership and client assignment.

## 5. Document APIs

Base path: `/api/clients/{client_id}/documents`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/clients/{client_id}/documents` | Upload a document |
| GET | `/api/clients/{client_id}/documents` | List client documents |
| GET | `/api/clients/{client_id}/documents/{document_id}` | Retrieve document details |
| PATCH | `/api/clients/{client_id}/documents/{document_id}/review` | Save human review corrections |

### Document upload

**Request:**

- Content-Type: `multipart/form-data`
- Field: `file`
- Supported prototype formats: PDF, PNG and JPEG.

The backend validates the upload, stores the original file and creates a persistent processing job.

### Document response

Document information includes:

- Document ID.
- Original filename.
- Content type and file size.
- Processing status.
- Extracted structured data.
- Error information, when applicable.
- Processing timestamps.

### Review corrections

The review endpoint accepts corrected structured fields and persists review metadata while retaining original extraction evidence.

## 6. AI Assistant API

Endpoint:

`POST /api/clients/{client_id}/assistant/ask`

### Request

```json
{
  "question": "What is the grand total of invoice NS-2048?"
}
```

### Response

```json
{
  "answer": "The grand total is Rs 4,720 [S1].",
  "citations": [
    {
      "source": "S1",
      "document_id": "document-uuid",
      "document_name": "invoice.pdf",
      "page": 1,
      "excerpt": "Grand Total: 4720"
    }
  ],
  "model": "groq",
  "cache_hit": false
}
```

The document ID, filename and excerpt above are illustrative response values.

### Behaviour

1. Validate the user's client workspace access.
2. Retrieve eligible documents.
3. Generate a normalized question hash and document fingerprint.
4. Check the tenant-scoped query cache.
5. Retrieve relevant page-level evidence on a cache miss.
6. Generate an answer using Groq.
7. Map answer source markers to document citations.
8. Store the answer and citations in the cache.
9. Return the answer, citations and cache status.

## 7. Health API

Endpoint:

`GET /api/health`

Purpose:

- Check backend availability.
- Expose service health information.
- Support basic deployment verification.

The health endpoint must not expose tenant-specific or confidential data.

## 8. Common Security Requirements

- All protected APIs validate the authenticated session.
- Client workspace access is checked on the server.
- Firm and client IDs are not trusted solely because they were supplied by the frontend.
- Database operations execute under the appropriate tenant context.
- Query cache entries are isolated by firm and client.
- Sensitive credentials and document contents must not be exposed in logs.

## 9. Error Handling

The API uses appropriate HTTP status codes.

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Forbidden operation |
| 404 | Resource unavailable or not accessible |
| 422 | Request validation failed |
| 502 | External AI service failure |

Error responses should provide a safe explanation without exposing internal stack traces or confidential data.

## 10. API Documentation

FastAPI provides interactive API documentation at:

`/api/docs`

The OpenAPI schema is available at:

`/api/openapi.json`

These endpoints can be used to inspect the actual request and response schemas exposed by the running backend.

---
**Project:** Practice Desk
**Document:** API Contracts
**Status:** Prototype API contract
