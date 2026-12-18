
# Practice Desk — High-Level Design (HLD)

## 1. Overview

Practice Desk is a multi-tenant document intelligence platform designed for accounting firms. It enables accountants to upload client documents, process invoices and scanned files, review extracted information, and ask evidence-backed questions through an AI assistant.

The platform is designed around three core principles:

- **Tenant isolation:** Firms and their client workspaces must remain isolated.
- **Reliable processing:** Document processing runs asynchronously so uploads do not block other work.
- **Traceable answers:** AI-generated answers must be supported by retrieved document evidence and page-level citations.

## 2. System Components

| Component | Responsibility |
|---|---|
| React + TypeScript frontend | User interface and client workspace workflows |
| FastAPI backend | REST APIs, authentication, authorization and business logic |
| PostgreSQL | Tenant data, users, documents, jobs, sessions and query cache |
| Background worker | Document extraction and processing |
| PDF extraction | Text extraction from selectable-text PDFs |
| OCR pipeline | Text recognition from scanned documents |
| Groq AI | Evidence-grounded answer generation |
| Local document storage | Uploaded document files in the current prototype |

## 3. High-Level Data Flow

1. An authenticated user selects an authorized client workspace.
2. The user uploads a PDF, PNG or JPEG document.
3. The backend validates the upload and creates a document and processing job.
4. The background worker retrieves the job.
5. The extraction pipeline extracts text and structured information.
6. OCR is used for scanned pages when required.
7. Extracted information and page-level text are persisted in PostgreSQL.
8. Successfully processed documents become available for retrieval.
9. The user asks a question in the AI Assistant.
10. The backend retrieves relevant evidence from authorized client documents.
11. Groq generates an answer using the retrieved evidence.
12. The response includes supporting document and page citations.
13. Repeated queries may reuse a cached answer when the document fingerprint is unchanged.

## 4. Tenant Boundaries

The platform follows a hierarchical tenant model:

- Firm: Top-level accounting practice and security boundary.
- User: Authenticated account.
- Membership: Relationship between a user and a firm.
- Client workspace: A firm's individual client environment.
- Assignment: Controls which members can access a client workspace.
- Document: Belongs to a firm and a client workspace.

Every tenant-sensitive operation must enforce firm-level and client-level access on the server. Client identifiers supplied by the frontend are never treated as proof of authorization.

PostgreSQL Row-Level Security provides an additional database-level isolation boundary.

## 5. Reliability and Processing

Document processing is asynchronous. Jobs move through queued, processing, completed or failed states.

The worker uses bounded retries and stale-job recovery. A failed document should not prevent unrelated jobs from being processed.

Previously ready documents remain searchable while a new upload is being processed.

## 6. Retrieval and Answer Generation

The AI Assistant retrieves relevant page-level evidence from ready or explicitly reviewable documents within the authorized client workspace.

The retrieved passages are passed to Groq with instructions to answer only from the supplied evidence.

Responses contain source identifiers, document names, page numbers and evidence excerpts. When evidence is insufficient, the system should return an explicit no-answer response rather than inventing facts.

Query caching is scoped by firm, client workspace, normalized question and document fingerprint.

## 7. Scalability Strategy

The prototype uses a modular architecture that can be scaled by separating:

- API instances for interactive requests.
- Background workers for document processing.
- OCR capacity for scanned documents.
- Database resources for metadata and query workloads.
- Object storage for uploaded documents.

Production capacity assumptions, backlog monitoring, resource limits and cost trade-offs are documented in `03_scalability_and_capacity.md` and `04_infrastructure_and_cost.md`.

## 8. Current Implementation and Limitations

The current prototype includes:

- FastAPI backend and React frontend.
- PostgreSQL tenant data and Row-Level Security.
- Background document processing.
- PDF text extraction and OCR.
- Structured invoice extraction and human corrections.
- Groq-powered AI Assistant with page-level citations.
- PostgreSQL-backed query caching.

Production-scale infrastructure, advanced fair scheduling, independently scalable OCR workers and comprehensive cross-firm evaluation remain areas for further validation.

## 9. Related Design Documents

- `01_system_architecture.md` — Component architecture and data flow.
- `02_multi_tenancy.md` — Tenant isolation and authorization boundaries.
- `03_scalability_and_capacity.md` — Workload assumptions, capacity and backlog signals.
- `04_infrastructure_and_cost.md` — Shared-resource limits and cost trade-offs.

---
**Project:** Practice Desk
**Document:** High-Level Design
**Status:** Prototype architecture and production design considerations
