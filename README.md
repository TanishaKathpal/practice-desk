# Practice Desk
### Document Intelligence for Accounting Teams

Practice Desk is a multi-tenant document intelligence platform designed for accounting practices. It helps accounting teams upload client documents, extract structured invoice information, review OCR results, and ask questions with answers traceable to their source documents.

Built as part of the **Unified Business Interface (UBI) SDE Take-Home Assignment — 2026**.

---

## Key Features

- **Authentication & Multi-Tenancy:** Secure authentication with firm-level and client-level access isolation.
- **Client Workspaces:** Organize documents and accounting operations by client.
- **Document Processing:** Upload and process PDF documents through background jobs.
- **OCR & Data Extraction:** Extract invoice information, including vendor details, invoice numbers, dates, GST information, totals, and line items.
- **Extraction Review:** Inspect extracted fields, identify uncertain OCR results, and save corrections.
- **Background Processing:** PostgreSQL-backed job queue with job status tracking, retries, and stale-job recovery.
- **AI Assistant:** Ask questions about uploaded client documents and receive source-grounded responses.
- **Verified Citations:** View document references, page numbers, and source excerpts supporting assistant responses.
- **Team & Access Management:** Manage firm members, roles, account status, and client assignments.
- **Processing Dashboard:** Monitor document status, processing activity, and extraction review flags.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Pydantic |
| Database | PostgreSQL |
| Database Migrations | Alembic |
| ORM | SQLAlchemy |
| Authentication | Argon2id password hashing, secure sessions |
| Document Processing | PyPDF, OCR, Tesseract |
| Image Processing | Pillow, PyPDFium2 |
| AI Integration | Groq API |
| Testing | Pytest, HTTPX |
| Code Quality | Ruff |
| Infrastructure | Docker, Docker Compose |

---

## Architecture Overview

Practice Desk follows a modular frontend-backend-worker architecture.

1. The React frontend communicates with the FastAPI backend.
2. The backend authenticates users and checks firm and client access.
3. Uploaded documents are stored and registered in PostgreSQL.
4. Processing jobs are queued for background execution.
5. The worker extracts document text and structured invoice information.
6. Extracted information is available for review and correction.
7. The AI assistant retrieves relevant document content and returns answers with citations.

### Architecture Diagram

```mermaid
flowchart TD
    U[Accounting User] --> F[React Frontend]
    F --> API[FastAPI Backend]
    API --> AUTH[Authentication & Access Control]
    API --> DB[(PostgreSQL)]
    API --> DOC[Document Upload]
    DOC --> JOB[Background Job Queue]
    JOB --> W[Document Processing Worker]
    W --> OCR[OCR & Invoice Extraction]
    OCR --> DB
    API --> AI[AI Assistant]
    AI --> RET[Document Retrieval]
    RET --> DB
    AI --> CIT[Source Citations]
    CIT --> F
```

---

## Repository Structure

```text
practice-desk/
│
├── backend/
│   ├── alembic/              # Database migrations
│   ├── app/
│   │   ├── api/              # API routes
│   │   ├── core/             # Configuration and security
│   │   ├── db/               # Database connectivity
│   │   ├── models/           # SQLAlchemy models
│   │   ├── services/         # Business logic and processing
│   │   └── worker/           # Background processing
│   ├── tests/                # Backend tests
│   └── pyproject.toml
│
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── lib/              # API clients and utilities
│   │   └── pages/            # Application pages
│   └── package.json
│
├── HLD/                      # High-Level Design
├── LLD/                      # Low-Level Design
├── evaluation/               # Evaluation evidence and test cases
├── scripts/                  # Supporting scripts
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Local Setup and Installation

### Prerequisites

Install the following:

- Python 3.12+
- Node.js and npm
- Docker Desktop
- Git
- Tesseract OCR
- PostgreSQL-compatible database (Docker Compose configuration is provided)

### 1. Clone the Repository

```bash
git clone https://github.com/TanishaKathpal/practice-desk.git
cd practice-desk
```

### 2. Configure Environment Variables

Create a local `.env` file using the example:

```powershell
Copy-Item .env.example .env
```

Configure the required database and AI provider credentials in `.env`.

**Never commit `.env` or expose API keys in the repository.**

### 3. Start PostgreSQL

From the project root:

```bash
docker compose up -d db
```

Verify the database container:

```bash
docker compose ps
```

### 4. Set Up the Backend

Open a terminal:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
```

Apply database migrations:

```bash
python -m alembic upgrade head
```

Start the API server:

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

Backend API:

`http://127.0.0.1:8001`

Interactive API documentation:

`http://127.0.0.1:8001/api/docs`

Health endpoint:

`http://127.0.0.1:8001/api/health`

### 5. Set Up the Frontend

Open another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open:

`http://localhost:5174`

The frontend uses the Vite development server and communicates with the backend through its configured API proxy.

### 6. Background Processing Worker

The background worker processes queued document jobs, performs extraction, updates document processing status, and supports recovery of stale jobs.

Run the worker using the project's configured worker entry point after starting PostgreSQL and the backend environment.

---

## Testing and Code Quality

### Backend Tests

From the backend directory:

```bash
python -m pytest -q
```

### Ruff Code Quality

```bash
python -m ruff check .
```

### Frontend Production Build

From the frontend directory:

```bash
npm run build
```

### Database Migration Status

From the backend directory:

```bash
python -m alembic current
```

---

## API Overview

The backend exposes REST APIs for:

| Module | Purpose |
|---|---|
| Authentication | Registration, login, sessions and logout |
| Firms | Firm information and member management |
| Clients | Client workspace management and assignments |
| Documents | Upload, list, inspect and review documents |
| Jobs | Background processing status |
| Assistant | Document-based question answering |
| Health | Application and database health |

Interactive API documentation is available at `/api/docs` when the backend is running.

---

## Security and Multi-Tenancy

Security and tenant isolation are core design considerations.

- Passwords are hashed using Argon2id.
- Sessions use secure token handling.
- Firm and client access checks are enforced by the backend.
- PostgreSQL Row-Level Security (RLS) provides an additional tenant-isolation boundary.
- Composite database constraints help maintain tenant consistency.
- Unauthorized access attempts are recorded through audit logging.
- AI document retrieval is scoped to the active client's authorized documents.

---

## Documentation

Detailed architecture and implementation documentation is available in the following folders:

### High-Level Design (HLD)

- System Architecture
- Multi-Tenant Architecture
- Scalability and Capacity Planning
- Infrastructure and Cost Considerations

### Low-Level Design (LLD)

- API Contracts
- Database Design
- Access Control
- Job Processing
- Citation Mapping
- Sequence Diagrams

### Evaluation

The `evaluation/` directory contains six evaluation documents covering:

1. Invoice Extraction
2. OCR Traceability
3. Tenant Isolation
4. Job Processing and Recovery
5. AI Retrieval and Citations
6. Cache Validation

Evaluation documents distinguish demonstrated behavior from scenarios that still require execution.

---

## Demo and Submission Information

**GitHub Repository:**  
https://github.com/TanishaKathpal/practice-desk

**Live Demo:** To be added after deployment.

**Reviewer Credentials:** To be provided after deployment, using a dedicated demo account.

---

## Current Implementation Notes

Practice Desk is a working take-home assignment prototype. Some production-scale capabilities, infrastructure configurations, and additional evaluation scenarios are documented as future enhancements rather than claimed as fully implemented.

The project prioritizes tenant isolation, document traceability, reliable background processing, and source-grounded AI responses.

---

## Author

**Tanisha Kathpal**

B.Tech — Computer Science Engineering (Data Science)

GitHub: [TanishaKathpal](https://github.com/TanishaKathpal)
