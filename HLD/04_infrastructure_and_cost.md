# Practice Desk — Infrastructure and Cost Design

## 1. Infrastructure Overview

Practice Desk uses a modular deployment architecture that separates frontend delivery, API processing, background document processing, persistent storage and external AI inference.

The prototype prioritizes low operational cost and ease of deployment. Production infrastructure can scale individual components independently.

## 2. Infrastructure Components

| Layer | Prototype | Production Evolution |
|---|---|---|
| Frontend | React + Vite | Static hosting with CDN |
| API | FastAPI + Uvicorn | Multiple API instances behind a load balancer |
| Database | PostgreSQL with pgvector | Managed PostgreSQL with backups and read replicas |
| Document storage | Local filesystem | Object storage with lifecycle policies |
| Job processing | PostgreSQL-backed jobs | Distributed worker pools |
| OCR | Tesseract | Dedicated scalable OCR workers |
| AI inference | Groq API | Configurable model provider with fallback strategy |
| Monitoring | Application logs | Centralized metrics, logs and alerts |

## 3. Deployment Architecture

The deployment consists of independently managed services:

- Frontend service delivers the user interface.
- Backend service handles authentication, API requests and tenant authorization.
- PostgreSQL stores persistent application and processing data.
- Worker service processes uploaded documents asynchronously.
- Storage service retains original uploaded files.
- External AI provider generates evidence-grounded responses.

The API and worker should be deployed separately so that document-processing workloads do not consume all resources required for interactive requests.

## 4. Shared Resource Management

In a multi-tenant environment, shared resources must be controlled to prevent one firm from affecting other firms.

Recommended controls include:

| Resource | Control |
|---|---|
| API requests | Per-user and per-firm rate limits |
| Database | Connection pooling and query timeouts |
| OCR | Global and per-firm concurrency limits |
| Worker CPU | Bounded worker concurrency |
| Worker memory | Memory limits per processing task |
| AI provider | Request timeouts and concurrency limits |
| Document storage | Upload limits and retention policies |
| Cache | Tenant-scoped keys and bounded retention |

Tenant-aware scheduling and resource quotas are production design recommendations; they are not claimed as fully implemented prototype features.

## 5. Failure and Recovery Strategy

### Database unavailable

- Reject operations that require persistence.
- Avoid acknowledging uploads as successfully queued if the transaction fails.
- Retry connections using bounded backoff where appropriate.

### Worker unavailable

- Preserve queued jobs in PostgreSQL.
- Restart workers without losing persisted job records.
- Recover stale processing jobs through the recovery mechanism.

### OCR failure

- Record the failed processing attempt.
- Preserve the original document.
- Retry transient failures within a configured limit.
- Mark permanent failures for review.

### AI provider unavailable

- Apply timeouts.
- Return a controlled error.
- Preserve extracted document data.
- Avoid inventing answers when generation fails.

## 6. Cost Trade-offs

| Design choice | Benefit | Trade-off |
|---|---|---|
| PostgreSQL-backed job queue | Simple and durable for prototype | Less specialized than a distributed broker |
| Local storage | Minimal setup cost | Limited horizontal scalability and durability |
| Tesseract OCR | Open-source and no per-page API charge | CPU usage and variable recognition quality |
| Groq API | Avoids operating GPU infrastructure | External provider dependency and usage limits |
| PostgreSQL query cache | Reuses repeated work | Requires invalidation and retention management |
| Modular monolith backend | Simple deployment and development | Components may need separation as load grows |

## 7. Storage Strategy

Original documents should be retained independently from extracted data.

The database stores metadata, processing state, extracted fields, page-level text and citations.

For production, object storage is preferred for original files because it offers durable storage and independent scaling.

Retention policies should consider firm requirements, document sensitivity and applicable compliance obligations.

## 8. Observability

Production monitoring should include:

- API request count and latency.
- Error rates by endpoint.
- Database query latency and connection usage.
- Queue depth and oldest job age.
- Worker utilization and processing duration.
- OCR failure rate.
- AI provider latency and error rate.
- Cache hit ratio.
- Storage consumption.

Logs should include correlation IDs and tenant-safe identifiers while avoiding passwords, session tokens, API keys and confidential document content.

## 9. Prototype Limitations

The current implementation is a working prototype, not a production-scale deployment.

Current infrastructure uses PostgreSQL, a PostgreSQL-backed job queue, local document storage, Tesseract OCR and Groq AI.

Distributed storage, automated horizontal scaling, advanced per-tenant resource quotas and centralized production monitoring remain future improvements.

## 10. Conclusion

The architecture balances simplicity, reliability and cost for a demonstrable prototype while providing a clear evolution path toward a multi-tenant production service.

---
**Project:** Practice Desk
**Document:** Infrastructure and Cost Design
**Status:** Prototype infrastructure with production recommendations
