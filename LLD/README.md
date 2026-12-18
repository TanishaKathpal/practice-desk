# Practice Desk — Low-Level Design (LLD)

## 1. Purpose

This document set describes the implementation-level design of Practice Desk, including API contracts, database entities, authorization checks, background job processing, citation mapping and document-processing sequences.

## 2. Design Documents

| Document | Description |
|---|---|
| 01_api_contracts.md | REST API endpoints, request and response structures |
| 02_database_design.md | Database tables, relationships, constraints and indexes |
| 03_access_control.md | Authentication, firm membership, client assignments and RLS |
| 04_job_processing.md | Job states, retries, deduplication and recovery |
| 05_citation_mapping.md | Mapping retrieved evidence to documents and pages |
| 06_sequence_diagrams.md | Upload-to-search and assistant request sequences |

## 3. Implementation Principles

- Validate every API request at the backend.
- Enforce firm and client workspace boundaries.
- Keep long-running document processing asynchronous.
- Persist processing state and recover interrupted jobs safely.
- Preserve original uploaded files and extraction evidence.
- Return source-backed answers with traceable citations.
- Prevent stale cached responses from being reused after document changes.

## 4. Implementation Status

The documents describe the current prototype implementation and distinguish implemented functionality from proposed production enhancements.

---
**Project:** Practice Desk
**Document:** Low-Level Design Index
