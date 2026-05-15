# AI Evaluation Platform

A production-grade evaluation framework for LLM-powered systems. Covers multi-dimensional prompt scoring, adversarial robustness testing, hallucination detection, regression tracking, and autonomous prompt self-improvement — all backed by the Anthropic Claude API.

---

## Overview

Building reliable AI products requires more than vibe-checking outputs. This platform operationalizes structured evaluation: every prompt is scored across five orthogonal dimensions, stress-tested against adversarial variants, and continuously compared against baselines to surface regressions before they reach production.

**Core capabilities:**

| Module | What it does |
|---|---|
| Evaluation Engine | Scores prompts on correctness, reasoning, hallucination risk, consistency, and safety |
| Adversarial Testing | Auto-generates edge cases, constraint conflicts, negation traps, and ambiguity injections |
| Hallucination Detector | Cross-references AI outputs for fabricated claims, unsupported statements, and false facts |
| Multi-Agent Debate | Three-agent Evaluator → Critic → Verifier pipeline for high-stakes verdict scoring |
| Regression Intelligence | Snapshots aggregate scores over time and flags per-dimension degradation |
| Self-Improvement Loop | Generates N prompt variants, evaluates each, and surfaces the highest-scoring rewrite |

---

## Architecture

```
┌─────────────────────┐     REST/JSON      ┌──────────────────────────┐
│   React 18 + Vite   │ ─────────────────► │   FastAPI (Python 3.11)  │
│   TailwindCSS        │                   │   SQLAlchemy (async)      │
│   Recharts           │ ◄───────────────── │   Pydantic v2             │
└─────────────────────┘                   └──────────┬───────────────┘
                                                      │
                                          ┌───────────▼───────────┐
                                          │   Anthropic Claude API │
                                          │   AsyncAnthropic SDK   │
                                          └───────────────────────┘
                                                      │
                                          ┌───────────▼───────────┐
                                          │  SQLite (dev)          │
                                          │  PostgreSQL (prod)     │
                                          └───────────────────────┘
```

The backend is fully async end-to-end — FastAPI with `asynccontextmanager` lifespan, `AsyncAnthropic` client, and `aiosqlite` driver. No sync blocking calls on the event loop.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, TailwindCSS v3, Recharts, Lucide React |
| Backend | FastAPI, Python 3.11, SQLAlchemy 2.0 (async), Pydantic v2 |
| AI | Anthropic Claude API — `claude-sonnet-4-20250514` |
| Database | SQLite + aiosqlite (dev) · PostgreSQL-ready (prod) |
| Infra | Docker, Docker Compose, Nginx (SPA + API proxy) |

---

## Getting Started

### Prerequisites

- Docker and Docker Compose
- An [Anthropic API key](https://console.anthropic.com/)

### Docker (recommended)

```bash
git clone https://github.com/manideep0921/ai-eval-platform.git
cd ai-eval-platform

cp .env.example .env
# Open .env and set ANTHROPIC_API_KEY=sk-ant-...

docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost |
| Backend API | http://localhost:8000 |
| Interactive API docs | http://localhost:8000/docs |

### Local Development

**Backend**

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend**

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

The Vite dev server proxies `/api` requests to `localhost:8000`, so no CORS configuration is needed locally.

---

## Project Structure

```
ai-eval-platform/
├── backend/
│   ├── app/
│   │   ├── api/                # Route handlers (evaluations, adversarial, hallucination, regression)
│   │   ├── core/               # Settings (pydantic-settings), DB engine, session factory
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── services/           # AI service layer — all Claude API calls live here
│   │   └── main.py             # App factory, lifespan, CORS, router registration
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/         # ScoreGauge, DebateModal, Toast, Sidebar, ErrorBoundary
│   │   ├── pages/              # Dashboard, EvaluatePage, AdversarialPage, ...
│   │   ├── hooks/              # usePolling
│   │   └── utils/              # Typed API client, formatting helpers
│   ├── nginx.conf              # SPA fallback + /api proxy to backend container
│   └── Dockerfile              # Multi-stage: Node build → Nginx serve
├── docker-compose.yml
└── .env.example
```

---

## API Reference

The full OpenAPI spec is available at `/docs` when the backend is running. Key endpoints:

```
POST   /api/evaluations/              Run a new evaluation
GET    /api/evaluations/              List evaluation runs
GET    /api/evaluations/stats         Aggregate stats + domain breakdown
POST   /api/evaluations/{id}/debate   Trigger multi-agent debate

POST   /api/adversarial/              Generate adversarial variants
GET    /api/adversarial/              List adversarial tests

POST   /api/hallucination/detect      Analyze a response for hallucinations

POST   /api/regression/snapshots      Capture a performance snapshot
GET    /api/regression/snapshots      List snapshots
POST   /api/regression/compare        Diff two snapshots

POST   /api/regression/self-improve   Start a self-improvement loop
GET    /api/regression/self-improve   List improvement runs

GET    /health                        Liveness + DB + API key check
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | — | **Required.** Your Anthropic API key |
| `DATABASE_URL` | `sqlite+aiosqlite:///./ai_eval.db` | SQLAlchemy async connection string |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Comma-separated allowed origins |
| `DEBUG` | `true` | Enables debug logging |
| `SECRET_KEY` | `dev-secret-key-...` | Change in production |

---

## Key Design Decisions

**Fully async backend.** Every Claude API call uses `anthropic.AsyncAnthropic` with `await`. Blocking sync calls on an async event loop cause starvation under concurrent requests — this is avoided entirely.

**SQL aggregations for stats.** The `/stats` endpoint uses `func.avg()` and `func.count()` with a GROUP BY domain query rather than loading all rows into Python. Stays fast as evaluation history grows.

**Pydantic v2 field validators.** Input validation (prompt length ≤ 8,000 chars, `num_variants` in 1–10) is enforced at the schema layer, not scattered across route handlers.

**Docker pip upgrade.** The base `python:3.11-slim` image ships with pip 21.x, which cannot resolve package metadata for `anthropic>=1.0` (PEP 658 format). The Dockerfile upgrades pip before installing requirements.

---

## Running Tests

```bash
cd backend
pytest tests/ -v
```

---

## Contributing

1. Fork the repository
2. Create a feature branch — `git checkout -b feature/your-feature`
3. Make changes and add tests where applicable
4. Open a pull request with a clear description of what changed and why
