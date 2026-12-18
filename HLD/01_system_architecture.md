# Practice Desk — System Architecture

## 1. Architecture Overview

Practice Desk follows a modular client-server architecture with asynchronous document processing.

The frontend communicates with a FastAPI backend through REST APIs. PostgreSQL stores application metadata, tenant information, document extraction results, processing jobs and cached assistant responses.

A separate background worker handles document processing so that long-running extraction and OCR tasks do not block interactive API requests.

## 2. System Architecture Diagram

```mermaid
flowchart TB
    U[Accountant / Firm User]
    FE[React + TypeScript Frontend]
    API[FastAPI Backend]

    AUTH[Authentication and Authorization]
    TENANT[Tenant and Client Access Checks]

    DB[(PostgreSQL)]
    STORE[(Document Storage)]
    QUEUE[Document Job Queue]
    WORKER[Background Worker]

    PDF[PDF Text Extraction]
    OCR[OCR Pipeline]
    STRUCT[Structured Data Extraction]

    RETRIEVE[Evidence Retrieval]
    CACHE[Assistant Query Cache]
    GROQ[Groq AI]
    CITE[Page-level Citations]

    U --> FE
    FE <--> API

    API --> AUTH
    AUTH --> TENANT

    TENANT --> DB
    API --> STORE
    API --> QUEUE

    QUEUE --> WORKER
    WORKER --> STORE
    WORKER --> PDF
    PDF --> OCR
    OCR --> STRUCT
    PDF --> STRUCT

    STRUCT --> DB

    FE -->|Ask a question| API
    API --> CACHE
    CACHE -->|Cache miss| RETRIEVE
    RETRIEVE --> DB
    RETRIEVE --> GROQ
    GROQ --> CITE
    CITE --> API
    API -->|Store reusable response| CACHE
    API --> FE
```

## 3. Component Responsibilities

| Component | Responsibility |
|---|---|
| React frontend | Upload, dashboard, client management, review and chat |
| FastAPI | Request validation, business logic and API orchestration |
| Authentication | Session validation and user identity |
| Tenant authorization | Firm membership and client assignment checks |
| PostgreSQL | Users, firms, memberships, clients, documents, jobs and cache |
| Document storage | Original uploaded files |
| Job queue | Persistent processing job records |
| Worker | Asynchronous document processing |
| PDF extraction | Selectable-text extraction |
| OCR | Scanned-page text recognition |
| Structured extraction | Invoice fields, totals and line items |
| Retrieval | Relevant evidence selection |
| Groq AI | Evidence-grounded answer generation |
| Citation layer | Source document and page references |

## 4. Document Upload and Processing Flow

1. The user authenticates and selects an authorized client workspace.
2. The frontend sends the document to the upload API.
3. The backend validates file type, size and client access.
4. The original file is stored and a document record is created.
5. A persistent processing job is inserted into PostgreSQL.
6. The API acknowledges the upload without waiting for extraction.
7. A worker claims the job and marks it as processing.
8. The worker extracts selectable text and invokes OCR for scanned content.
9. Structured information, page transcription and processing status are saved.
10. Successfully processed documents become available to the retrieval service.

## 5. AI Question and Answer Flow

1. The user submits a question from the selected client workspace.
2. The backend validates the user's firm membership and client assignment.
3. The backend loads eligible documents belonging to that workspace.
4. A document fingerprint and normalized question hash are generated.
5. The query cache is checked.
6. If a valid cache entry exists, the stored answer and citations are returned.
7. Otherwise, relevant page-level evidence is retrieved.
8. Retrieved evidence is sent to Groq for answer generation.
9. The answer's source identifiers are mapped to document IDs and page numbers.
10. The response and citations are stored in the cache.
11. The frontend displays the answer and source evidence.

## 6. Security Boundaries

- Authentication is enforced before protected operations.
- Firm membership is validated on the backend.
- Client workspace assignments are checked for client-level operations.
- PostgreSQL Row-Level Security provides an additional tenant boundary.
- Uploaded files and extraction results are scoped to their owning firm and client.
- AI retrieval and query caching are restricted to the authorized client workspace.
- Secrets remain server-side.

## 7. Failure Handling

- Invalid uploads are rejected before processing.
- Extraction failures are recorded against the affected document and job.
- Failed jobs use bounded retries.
- Stale processing jobs can be recovered.
- Previously ready documents remain available during new uploads.
- AI provider failures return a controlled API error rather than fabricated answers.

## 8. Architecture Evolution

The prototype uses PostgreSQL-backed job records and local document storage. A production deployment can evolve toward dedicated object storage, independently scaled API instances, distributed worker pools and dedicated OCR capacity.

Production deployment details and capacity assumptions are described in the scalability and infrastructure documents.

---
**Project:** Practice Desk
**Document:** System Architecture
**Status:** Prototype architecture
