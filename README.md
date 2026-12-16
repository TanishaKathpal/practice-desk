# Practice Desk

Document intelligence SaaS for accounting practices — UBI SDE Take-Home Assignment.

## Repository Structure

```text
practice-desk/
├── frontend/     # React + TypeScript + Vite + Tailwind CSS + shadcn-style UI
├── backend/      # FastAPI + Pydantic API server
├── worker/       # Background PostgreSQL-backed extraction & indexing worker
├── HLD/          # High-Level Design documents & system diagrams
├── LLD/          # Low-Level Design documents, schemas & API contracts
├── evaluation/   # Repeatable evaluation checks & fixture test harness
└── scripts/      # Local dev, seed, and migration helpers
```

## Quick Start (Milestone 1 Foundation)

### Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000
```

Health check: `GET http://localhost:8000/api/health`

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
