# Practice Desk — Background Job Processing

## 1. Overview

Practice Desk processes uploaded documents asynchronously using a PostgreSQL-backed job queue and a separate background worker.

The API creates persistent jobs and returns without waiting for PDF extraction or OCR to finish.

The worker claims eligible jobs, processes documents and persists the results.

## 2. Job Data Model

Each job contains:

| Field | Purpose |
|---|---|
| id | Unique job identifier |
| firm_id | Owning firm |
| client_workspace_id | Associated client |
| document_id | Associated document |
| created_by | User who initiated processing |
| type | Processing task type |
| status | Current job state |
| payload | Job parameters |
| attempts | Number of attempts |
| max_attempts | Maximum allowed attempts |
| available_at | Earliest execution time |
| locked_at | Time job was claimed |
| locked_by | Worker identifier |
| last_error | Most recent failure |
| created_at | Creation timestamp |
| updated_at | Last update timestamp |

## 3. Job Lifecycle

```mermaid id="8jv4lk"
stateDiagram-v2
    [*] --> Queued
    Queued --> Processing: Worker claims job
    Processing --> Completed: Extraction succeeds
    Processing --> Queued: Retry allowed
    Processing --> Failed: Attempts exhausted
    Processing --> Queued: Stale job recovered
    Queued --> Processing: Worker claims again
    Completed --> [*]
    Failed --> [*]
```

### Job states

| State | Meaning |
|---|---|
| queued | Waiting for worker execution |
| processing | Claimed by a worker |
| completed | Processing finished successfully |
| failed | Processing permanently failed |

The document also maintains its own status, including uploaded, queued, processing, ready, failed and review-required states.

## 4. Job Creation

When a user uploads a document:

1. Validate the user and client access.
2. Validate the uploaded file.
3. Store the original file.
4. Create the document record.
5. Create a persistent processing job.
6. Commit the transaction.
7. Return the upload response.

The worker processes the job independently of the upload request.

## 5. Atomic Job Claiming

Workers claim jobs through the PostgreSQL function:

`claim_next_document_job`

The claim operation is designed to prevent multiple workers from processing the same job simultaneously.

The function uses database-side locking and controlled state transitions.

A dedicated restricted queue role is used for the security-sensitive job-claiming function.

## 6. Processing Pipeline

The worker performs the following steps:

1. Claim a queued job.
2. Mark the document as processing.
3. Load the original document.
4. Extract selectable PDF text.
5. Run OCR for scanned pages when needed.
6. Extract structured invoice information.
7. Persist page-level text and structured results.
8. Update the document status.
9. Mark the job as completed.

If processing fails, the worker records the error and evaluates whether another attempt is permitted.

## 7. Retry Strategy

Retries are bounded by the job's `max_attempts` configuration.

A retry is appropriate for temporary failures such as:

- Temporary file access errors.
- Transient dependency failures.
- Recoverable database connectivity issues.

Permanent failures, such as unsupported files or unrecoverable extraction errors, should not be retried indefinitely.

The retry mechanism should update the attempt count and schedule the next eligible execution time.

## 8. Stale Job Recovery

A worker can crash or become unavailable while a job is marked as processing.

The recovery function:

`recover_stale_document_jobs()`

identifies jobs whose processing lease has expired or whose processing state has become stale.

Recovery behaviour:

1. Identify stale processing jobs.
2. Check remaining attempts.
3. Return retryable jobs to the queued state.
4. Mark exhausted jobs as failed.
5. Clear or update worker ownership metadata.
6. Allow an available worker to claim the job again.

This prevents permanently stuck jobs after worker failure.

## 9. Failure Handling

| Failure | Expected handling |
|---|---|
| Unsupported document format | Reject upload |
| Corrupted PDF | Mark processing failure |
| OCR dependency failure | Retry if transient |
| Worker crash | Recover stale job |
| Maximum attempts reached | Mark job failed |
| Database failure | Roll back incomplete transaction |
| AI provider failure | Return controlled API error |

The original uploaded file should be preserved even when processing fails.

## 10. Idempotency and Duplicate Processing

Job processing should be safe against repeated execution.

Recommended safeguards:

- Use document identifiers to associate processing work.
- Use atomic job claiming.
- Persist extraction results consistently.
- Avoid creating duplicate completed results when a retry occurs.
- Use document content hashes for upload duplicate detection where implemented.
- Introduce explicit idempotency keys for future client-triggered retry operations.

The current prototype uses persistent jobs and atomic claiming. A complete per-stage idempotency and upload-deduplication mechanism requires additional validation.

## 11. Worker Scheduling and Resource Limits

The worker polls for available jobs at a configured interval.

The prototype also periodically runs stale-job recovery.

Production improvements include:

- Tenant-aware fair scheduling.
- Per-firm concurrency limits.
- Separate OCR and text-extraction worker pools.
- Worker CPU and memory limits.
- Queue depth monitoring.
- Oldest-job-age alerts.
- Dead-letter handling for permanently failed work.

These are production design enhancements, not claims of completed prototype functionality.

## 12. Observability

The following metrics should be monitored:

- Queued job count.
- Processing job count.
- Completed and failed job count.
- Average processing duration.
- Retry count.
- Stale-job recovery count.
- Oldest queued job age.
- Worker availability.

These signals help identify bottlenecks and processing failures.

---
**Project:** Practice Desk
**Document:** Background Job Processing
**Status:** PostgreSQL-backed prototype worker design
