# Practice Desk — Evaluation Evidence

## 1. Purpose

This folder contains repeatable evaluation checks for the Practice Desk application.

The objective is to verify document processing, extraction accuracy, tenant isolation, retrieval quality, citation traceability, caching and recovery behaviour.

The evaluation distinguishes between:

- **Expected result:** What the system should do.
- **Observed result:** What actually happened during testing.
- **Evidence:** API response, test output, screenshot or database result.
- **Status:** Pass, Fail or Not Tested.

## 2. Evaluation Coverage

| Test ID | Evaluation Area | What It Validates |
|---|---|---|
| EV-01 | Document extraction | Invoice fields and line items |
| EV-02 | OCR and traceability | Page-level extracted evidence |
| EV-03 | Tenant isolation | Cross-firm and client access restrictions |
| EV-04 | Background processing | Job lifecycle, retries and recovery |
| EV-05 | AI retrieval and citations | Evidence-grounded answers and source mapping |
| EV-06 | Cache behaviour | Repeated-query reuse and stale-result prevention |

## 3. Test Environment

Record the environment used for each evaluation run.

| Component | Configuration |
|---|---|
| Backend | FastAPI |
| Frontend | React, TypeScript and Vite |
| Database | PostgreSQL with pgvector |
| Document processing | pypdf, pypdfium2 and Tesseract OCR |
| AI model | Groq API — configured model |
| Test framework | pytest |
| Operating system | Windows |

## 4. Evidence Format

Each test should document:

1. Test ID and title.
2. Objective.
3. Preconditions and input.
4. Steps performed.
5. Expected output.
6. Observed output.
7. Pass/fail status.
8. Supporting evidence or screenshot.
9. Failure notes and limitations.

## 5. Evaluation Summary

| Test ID | Area | Status |
|---|---|---|
| EV-01 | Invoice extraction | Pending documentation |
| EV-02 | OCR and page traceability | Pending documentation |
| EV-03 | Tenant isolation | Pending documentation |
| EV-04 | Job processing and recovery | Pending documentation |
| EV-05 | AI retrieval and citations | Pending documentation |
| EV-06 | Cache reuse and stale-result prevention | Pending documentation |

Statuses must be updated only after the corresponding test has actually been executed.

## 6. Important Evaluation Principles

- Use the same input when checking repeatability.
- Do not report expected results as observed results.
- Preserve screenshots, API responses and test logs.
- Record failed checks instead of hiding them.
- Do not claim production-scale performance based on local testing.
- Clearly distinguish implemented functionality from future improvements.

---
**Project:** Practice Desk
**Folder:** evaluation
**Purpose:** Repeatable testing and submission evidence
