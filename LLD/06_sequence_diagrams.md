# Practice Desk — Sequence Diagrams

## 1. Overview

This document describes the major interactions between the frontend, backend API, PostgreSQL database, background worker, document extraction services and AI assistant.

It covers:

1. User authentication.
2. Document upload and job creation.
3. Background document processing.
4. Extraction review and correction.
5. AI question answering and citation generation.

## 2. User Authentication

```mermaid
sequenceDiagram
    actor User
    participant UI as Frontend
    participant API as FastAPI
    participant DB as PostgreSQL

    User->>UI: Enter login credentials
    UI->>API: POST /api/auth/login
    API->>DB: Find user by email
    DB-->>API: User record
    API->>API: Verify Argon2id password
    API->>DB: Create session with token hash
    DB-->>API: Session created
    API-->>UI: Set HttpOnly session cookie
    UI-->>User: Show authenticated dashboard
```

## 3. Document Upload and Job Creation

```mermaid
sequenceDiagram
    actor User
    participant UI as Frontend
    participant API as FastAPI
    participant Auth as Access Control
    participant Storage as File Storage
    participant DB as PostgreSQL

    User->>UI: Select PDF and client workspace
    UI->>API: POST /api/clients/{client_id}/documents
    API->>Auth: Validate session and client access
    Auth-->>API: Access permitted
    API->>API: Validate file type and size
    API->>Storage: Store original PDF
    Storage-->>API: Storage key
    API->>DB: Create document record
    API->>DB: Create queued processing job
    DB-->>API: Document and job IDs
    API-->>UI: Return upload response
    UI-->>User: Display processing status
```

## 4. Background Document Processing

```mermaid
sequenceDiagram
    participant Worker
    participant Queue as PostgreSQL Job Queue
    participant Storage as File Storage
    participant Extract as Extraction Service
    participant OCR as OCR Engine
    participant DB as PostgreSQL

    Worker->>Queue: Claim next available job
    Queue-->>Worker: Claimed job
    Worker->>DB: Mark document processing
    Worker->>Storage: Load original PDF
    Storage-->>Worker: PDF content
    Worker->>Extract: Extract PDF text and structure
    Extract->>OCR: Process scanned pages if needed
    OCR-->>Extract: OCR text
    Extract-->>Worker: Page text and structured data
    Worker->>DB: Persist extraction results
    Worker->>DB: Update document status
    Worker->>Queue: Mark job completed
```

## 5. Failure and Recovery

```mermaid
sequenceDiagram
    participant Worker
    participant Queue as PostgreSQL
    participant Recovery as Recovery Scheduler

    Worker->>Queue: Claim processing job
    Queue-->>Worker: Job claimed
    Worker->>Worker: Processing fails or worker stops

    Note over Queue: Job remains processing

    Recovery->>Queue: Run stale-job recovery
    Queue->>Queue: Check lease and attempt count

    alt Attempts remain
        Queue->>Queue: Reset job to queued
        Note over Queue: Another worker can claim it
    else Attempts exhausted
        Queue->>Queue: Mark job failed
    end
```

## 6. Extraction Review and Correction

```mermaid
sequenceDiagram
    actor Accountant
    participant UI as Frontend
    participant API as FastAPI
    participant Auth as Access Control
    participant DB as PostgreSQL

    Accountant->>UI: Open document review
    UI->>API: GET document details
    API->>Auth: Validate client and document access
    Auth-->>API: Access permitted
    API->>DB: Load extracted data
    DB-->>API: Structured fields and evidence
    API-->>UI: Return document details
    UI-->>Accountant: Display extracted fields

    Accountant->>UI: Correct invoice field
    UI->>API: PATCH review corrections
    API->>Auth: Validate access
    Auth-->>API: Access permitted
    API->>DB: Save corrected values and review metadata
    DB-->>API: Updated record
    API-->>UI: Return updated document
    UI-->>Accountant: Show saved corrections
```

## 7. AI Question Answering and Citation Generation

```mermaid
sequenceDiagram
    actor Accountant
    participant UI as Frontend
    participant API as FastAPI
    participant Auth as Access Control
    participant DB as PostgreSQL
    participant Retrieval as Retrieval Service
    participant Groq as Groq LLM

    Accountant->>UI: Ask question about client documents
    UI->>API: POST /api/clients/{client_id}/assistant/ask
    API->>Auth: Validate session and client access
    Auth-->>API: Access permitted
    API->>DB: Load eligible client documents
    DB-->>API: Document records
    API->>DB: Check scoped answer cache
    DB-->>API: Cache lookup result

    alt Cache hit
        API-->>UI: Return cached answer and citations
    else Cache miss
        API->>Retrieval: Retrieve relevant document pages
        Retrieval-->>API: Ranked evidence sources
        API->>Groq: Question and source evidence
        Groq-->>API: Answer with citation markers
        API->>API: Map markers to retrieved sources
        API->>DB: Save answer and citations in cache
        API-->>UI: Return answer and citations
    end

    UI-->>Accountant: Display answer and source cards
```

## 8. End-to-End System Flow

```mermaid
flowchart TD
    A[User Login] --> B[Select Client Workspace]
    B --> C[Upload PDF]
    C --> D[Validate and Store Document]
    D --> E[Create Processing Job]
    E --> F[Background Worker]
    F --> G[Text Extraction and OCR]
    G --> H[Structured Data and Page Evidence]
    H --> I[Document Review]
    I --> J[Correct Extracted Fields]
    J --> K[Ask AI Assistant]
    K --> L[Retrieve Relevant Evidence]
    L --> M[Generate Grounded Answer]
    M --> N[Map Citations]
    N --> O[Display Answer and Sources]
```

## 9. Design Considerations

- Authentication and authorization are checked before accessing protected client resources.
- Document processing is asynchronous so uploads do not depend on extraction completion.
- Jobs are persisted in PostgreSQL to support worker recovery.
- Original documents are retained as source evidence.
- OCR and text extraction preserve page-level references.
- Human review allows corrections to extracted information.
- AI retrieval is restricted to documents accessible within the selected client workspace.
- Cached answers are scoped by firm, client, question and document fingerprint.
- Citations allow users to verify generated answers against source documents.

## 10. Implementation Scope

The sequence diagrams describe the current prototype architecture and its intended interactions.

Production enhancements may include object storage, distributed worker pools, advanced retry policies, direct PDF citation highlighting and additional monitoring.

---
**Project:** Practice Desk
**Document:** Sequence Diagrams
**Status:** LLD documentation complete
