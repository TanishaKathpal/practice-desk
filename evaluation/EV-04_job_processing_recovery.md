# EV-04 — Background Processing and Recovery

## 1. Objective

Verify that Practice Desk processes uploaded documents asynchronously using persistent jobs and can recover from interrupted or failed processing.

## 2. Test Environment

| Component | Configuration |
|---|---|
| Backend | FastAPI |
| Job queue | PostgreSQL |
| Worker | Background document worker |
| Database | PostgreSQL |
| Recovery mechanism | Stale-job recovery |
| Test framework | pytest |

## 3. Test Case 1: Job Creation

**Input:** Upload a valid PDF to an authorized client workspace.

**Expected:**
- A document record is created.
- A processing job is added to PostgreSQL.
- The job starts in the queued state.
- The API returns the document and job information.

**Observed:** Record the actual API response.

## 4. Test Case 2: Successful Processing

**Input:** A queued document-processing job.

**Expected:**
- Worker claims the job.
- Job status changes to processing.
- Document extraction is performed.
- Extracted data is persisted.
- Job reaches completed status.
- Document becomes available for review.

**Observed:** Record the actual document and job statuses.

## 5. Test Case 3: Processing Failure

**Input:** A document-processing job that encounters an extraction failure.

**Expected:**
- Failure information is recorded.
- The worker does not silently mark unsuccessful processing as completed.
- Retry or terminal failure behaviour follows the configured attempt policy.

**Observed:** Record the actual error and resulting job status.

## 6. Test Case 4: Stale Job Recovery

**Input:** A job that remains in processing after its worker stops unexpectedly.

**Expected:**
- Recovery identifies the stale job.
- Eligible jobs return to the queued state.
- Another worker can claim the recovered job.
- Jobs that exhaust their allowed attempts become failed.

**Observed:** Record the recovery function result and database status.

## 7. Job Lifecycle

```mermaid id="8g9p1v"
stateDiagram-v2
    [*] --> queued
    queued --> processing: Worker claims job
    processing --> completed: Successful processing
    processing --> queued: Retry or stale recovery
    processing --> failed: Attempts exhausted
    completed --> [*]
    failed --> [*]
```

## 8. Expected vs Observed Results

| Validation | Expected | Observed |
|---|---|---|
| Job creation | Persistent queued job | Pending execution |
| Worker claim | Processing state | Pending execution |
| Successful extraction | Completed job | Pending execution |
| Failure handling | Error recorded | Pending execution |
| Stale-job recovery | Eligible job requeued | Pending execution |
| Maximum attempts | Terminal failed state | Pending execution |

## 9. Existing Implementation

The prototype includes:

- Persistent PostgreSQL job records.
- Worker-side job claiming.
- Processing status updates.
- Configured maximum attempts.
- Recorded processing errors.
- Stale-job recovery.
- Database-backed queue functions.

Backend tests have previously passed. Individual recovery scenarios still require dedicated execution evidence.

## 10. Evidence to Attach

- Job record before processing.
- Job record after successful processing.
- Worker logs.
- Failed job details.
- Stale-job recovery output.
- Database status before and after recovery.
- Relevant pytest output.

## 11. Limitations

- Local worker tests do not establish distributed production throughput.
- Worker concurrency and recovery behaviour should be tested under load.
- Production deployment should include monitoring, alerting and operational retry controls.

---
**Project:** Practice Desk
**Evaluation ID:** EV-04
**Area:** Background Processing and Reliability
