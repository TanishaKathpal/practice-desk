# Practice Desk — Scalability and Capacity Planning

## 1. Scalability Goals

Practice Desk is designed to support accounting teams across thousands of independent firms.

The prototype uses a modular architecture that separates interactive API requests from asynchronous document processing. This allows the API and worker capacity to scale independently as demand increases.

The production design prioritizes:

- Predictable document processing latency.
- Fair resource allocation across firms.
- Tenant isolation under concurrent workloads.
- Reliable recovery from worker and dependency failures.
- Controlled infrastructure costs.

## 2. Production Workload Assumptions

The following values are planning assumptions for a hypothetical production deployment, not measured prototype performance.

| Metric | Planning assumption |
|---|---:|
| Registered accounting firms | 2,000 |
| Total registered accountants | 10,000 |
| Peak active users | 1,000 |
| Average documents per firm per day | 25 |
| Daily document volume | 50,000 |
| Average pages per document | 5 |
| Daily pages processed | 250,000 |
| Average document size | 2 MB |
| Peak concurrent assistant requests | 50 |

These assumptions provide a baseline for capacity estimation. Actual infrastructure sizing must be adjusted using observed traffic, document sizes and processing latency.

## 3. Independent Scaling Strategy

| Component | Scaling approach |
|---|---|
| Frontend | Static hosting and CDN |
| FastAPI | Multiple stateless API instances behind a load balancer |
| PostgreSQL | Connection pooling, indexing and read replicas when needed |
| Background workers | Horizontal scaling based on queue backlog |
| OCR processing | Separate bounded worker pool |
| Document storage | Object storage with lifecycle policies |
| AI requests | Concurrency limits, timeouts and controlled retries |

API instances should remain stateless so that additional instances can be deployed without moving session or document data between servers.

## 4. Queue Backlog Monitoring

Document processing uses persistent jobs stored in PostgreSQL.

The system should monitor:

- Number of queued jobs.
- Age of the oldest queued job.
- Number of processing jobs.
- Average and maximum processing duration.
- Failed job count and retry count.
- Worker availability.
- OCR dependency latency and error rate.

A growing queue depth or increasing age of the oldest job indicates that incoming work is exceeding processing capacity.

Workers can be scaled horizontally when backlog thresholds are exceeded.

## 5. Fair Scheduling Across Firms

A single busy firm should not consume all available OCR resources.

Production scheduling should use tenant-aware fairness controls:

1. Track pending work per firm.
2. Apply per-firm concurrency limits.
3. Process jobs using fair scheduling, such as weighted round-robin.
4. Reserve worker capacity for other tenants.
5. Apply global OCR concurrency limits.
6. Prevent one firm's repeated failures from blocking unrelated jobs.

The current prototype uses a PostgreSQL-backed job queue. Advanced tenant-aware scheduling is a production design enhancement and should not be confused with a fully implemented scheduler.

## 6. Capacity Planning

Capacity should be estimated using measured service times rather than document count alone.

For example, if a worker processes an average of 30 pages per minute, the theoretical processing capacity of four workers is:

30 × 4 = 120 pages per minute.

Actual throughput will be lower due to database operations, file handling, OCR overhead and model dependencies.

Worker capacity should be increased when sustained queue growth indicates that processing demand exceeds available throughput.

## 7. Shared Resource Limits

The following limits should be enforced in a production deployment:

- Maximum upload size per document.
- Maximum documents per upload batch.
- Per-firm upload rate limits.
- Maximum concurrent OCR tasks.
- Maximum worker memory and CPU usage.
- Maximum AI request concurrency.
- Database connection pool limits.
- Request timeouts and bounded retries.

The current prototype has an upload size limit configured at 20 MB. Other production limits require explicit configuration and validation.

## 8. Slow or Unavailable Dependencies

### OCR failure

- Record the processing failure.
- Apply bounded retry for transient errors.
- Preserve the original uploaded document.
- Mark permanently failed work for review.

### AI provider failure

- Apply request timeouts.
- Avoid unlimited retries.
- Return a controlled error to the user.
- Preserve the document and retrieval data for a later request.

### Database slowdown

- Use connection pooling.
- Monitor slow queries and connection saturation.
- Optimize frequently used tenant-scoped queries.
- Avoid allowing worker transactions to remain open during long OCR operations.

## 9. Performance Signals

| Signal | What it indicates |
|---|---|
| Queue depth | Pending processing workload |
| Oldest job age | User-visible processing delay |
| Worker utilization | Processing capacity usage |
| OCR latency | Image-processing bottlenecks |
| API p95 latency | Interactive request performance |
| Database connection usage | Database saturation |
| AI provider error rate | External model reliability |
| Cache hit ratio | Reuse effectiveness |

## 10. Scaling Evolution

The prototype is suitable for demonstrating the end-to-end workflow. A production system would evolve incrementally:

1. Move document storage to durable object storage.
2. Introduce distributed worker pools.
3. Add tenant-aware queue scheduling.
4. Add monitoring and alerting.
5. Scale API and OCR workers independently.
6. Introduce database read scaling when justified by workload.
7. Add automated capacity and cost monitoring.

---
**Project:** Practice Desk
**Document:** Scalability and Capacity Planning
**Status:** Production planning assumptions; not a measured load-test report
