# 🧠 AI Evaluation & Self-Improvement Platform

A production-grade autonomous AI evaluation platform that continuously tests, benchmarks, diagnoses, and improves AI agents/models.

## 🚀 Features

- **AI Evaluation Engine** — Tests prompts/agents for correctness, reasoning, consistency, hallucinations, latency
- **Adversarial Prompt Generator** — Automatically creates edge cases, jailbreak attempts, and ambiguity tests
- **Hallucination Detector** — Cross-checks outputs, verifies facts, computes confidence scores
- **Multi-Agent Debate Evaluator** — Evaluator → Critic → Verifier debate pipeline
- **Regression Intelligence** — Tracks performance over time, detects degradation across domains
- **Self-Improvement Loop** — Automatically rewrites weak prompts and selects best-performing variants

## 🏗️ Architecture

```
Frontend (React + Vite)  →  Backend (FastAPI)  →  Claude API (Anthropic)
                                    ↓
                              SQLite (dev) / PostgreSQL (prod)
```

## 📦 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, TailwindCSS, Recharts |
| Backend | FastAPI, Python 3.11, SQLAlchemy, Pydantic |
| AI | Anthropic Claude API (claude-sonnet-4-20250514) |
| Database | SQLite (dev), PostgreSQL (prod-ready) |
| Containerization | Docker + Docker Compose |

## ⚡ Quick Start

### Prerequisites
- Docker & Docker Compose
- Anthropic API key

### 1. Clone & Configure
```bash
git clone <your-repo>
cd ai-eval-platform
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

### 2. Run with Docker
```bash
docker compose up --build
```

### 3. Access
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

### Local Development (without Docker)

**Backend:**
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## 📁 Project Structure

```
ai-eval-platform/
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI route handlers
│   │   ├── core/         # Config, DB, security
│   │   ├── models/       # SQLAlchemy ORM models
│   │   ├── services/     # Business logic & AI services
│   │   └── main.py       # FastAPI app entry point
│   ├── tests/            # Pytest test suite
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── pages/        # Page-level components
│   │   ├── hooks/        # Custom React hooks
│   │   └── utils/        # API client, helpers
│   └── package.json
├── docker-compose.yml
├── .env.example
└── README.md
```

## 🧪 Running Tests

```bash
cd backend
pytest tests/ -v
```

## 🔧 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ANTHROPIC_API_KEY` | Your Anthropic API key | ✅ |
| `DATABASE_URL` | DB connection string | Optional (defaults to SQLite) |
| `CORS_ORIGINS` | Allowed frontend origins | Optional |

## 📊 Core Concepts

### Evaluation Run
An evaluation run tests a prompt against multiple dimensions: correctness, reasoning, hallucination risk, consistency, and safety.

### Adversarial Testing
The platform generates increasingly complex variants of your prompt to stress-test your AI system's reasoning robustness.

### Regression Tracking
Every run is stored and compared against baselines. You'll know immediately if a model update degrades performance.

### Self-Improvement Loop
The platform identifies underperforming prompts and automatically generates improved variants, tests them, and surfaces the winners.

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit (`git commit -m 'Add amazing feature'`)
4. Push (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.
