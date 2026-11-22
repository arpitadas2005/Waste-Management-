# AI-Powered Food Waste Management Platform — Final Project Handover Guide

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: Operational Handover, Deployment Runbook & Maintenance Guide  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Phase**: Phase 5 — Final Acceptance Testing, Project Freeze & Submission Handover  
**Date**: October 2026  
**Audience**: System Administrators, Evaluation Committee, Incoming Maintainers  

---

## 1. Handover Overview & Repository Identity

This document serves as the operational handover package for the **AI-Powered Food Waste Management Platform**. It details the exact procedures required to install, configure, verify, test, demonstrate, and maintain the platform.

### Repository & Version Control Identifiers:
- **Repository URL**: `https://github.com/arpitadas2005/AI-Powered-Food-Waste-Platform-Surplus-Identification-Redistribution-Optimization-OCT-2026.git`
- **Active Git Branch**: `main` (synchronized with `origin/main` and `origin/Infosys`)
- **Verified Commit Hash**: `73cbd57ac27661c082b5856998262132f1762fa4`
- **Release Candidate Tag**: `v1.0.0-rc1`
- **Database Schema Migration Head**: `d7ba25360bd9 (head)`

---

## 2. Software Prerequisites & Runtime Requirements

The host workstation or server must meet the following baseline specifications:

| Runtime / Tool | Minimum Version | Recommended Version | Verification Command |
| :--- | :--- | :--- | :--- |
| **Python** | 3.10+ | 3.11.x | `python --version` |
| **Node.js** | 18.0.0+ | 20.x LTS | `node --version` |
| **npm** | 9.0.0+ | 10.x | `npm --version` |
| **Git** | 2.30+ | 2.40+ | `git --version` |
| **Database** | SQLite 3.35+ (local) | PostgreSQL 15+ (cloud) | `sqlite3 --version` |

---

## 3. Environment Configuration

### 3.1 Template Setup
From the project root:
```bash
# Windows:
copy .env.example .env

# Linux / macOS:
cp .env.example .env
```

### 3.2 Security Configuration (`.env`)
Generate a cryptographically strong signing key:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```
Populate `.env` with the generated secret:
```ini
PROJECT_NAME="AI-Powered Food Waste Management Platform"
ENVIRONMENT="development"
DEBUG="False"

# Cryptographic Secret (32-byte hex string)
SECRET_KEY="<paste_generated_32_byte_hex_key_here>"
JWT_ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES="30"
REFRESH_TOKEN_EXPIRE_DAYS="7"

# Database Connection (SQLite default for local evaluation)
DATABASE_URL="sqlite:///./waste_management.db"

# CORS Configuration
BACKEND_CORS_ORIGINS='["http://localhost:3000","http://127.0.0.1:3000","http://localhost:5173","http://127.0.0.1:5173"]'

# ML Models Directory
MODEL_DIR="./data/models"

# Frontend Configuration
VITE_API_BASE_URL="/api/v1"
```

> [!CAUTION]
> **Secret Protection**: Never commit `.env` containing real keys to version control. The `.gitignore` file is configured to strictly exclude `.env` and `.env.local`.

---

## 4. Database Setup & Migrations

The database uses Alembic to manage relational schema versioning:

```bash
# 1. Activate Python virtual environment
.\.venv\Scripts\Activate.ps1   # Windows PowerShell
source .venv/bin/activate      # Linux / macOS

# 2. Upgrade database to the migration head
cd backend
alembic upgrade head
cd ..
```

*Verification*: Check current database version:
```bash
cd backend && alembic current && cd ..
# Expected Output: d7ba25360bd9 (head)
```

---

## 5. Service Startup Instructions

Start the backend and frontend in separate terminal windows:

### Terminal 1: Backend ASGI Server (FastAPI)
```bash
python -m uvicorn backend.app.main:app --reload --port 8000 --host 127.0.0.1
```
- API Server: `http://127.0.0.1:8000`
- Interactive OpenAPI Swagger UI: `http://127.0.0.1:8000/docs`
- Redoc API Documentation: `http://127.0.0.1:8000/redoc`

### Terminal 2: Frontend SPA (React / Vite)
```bash
cd frontend
npm install
npm run dev
```
- Single Page Application: `http://localhost:5173` (or `http://localhost:3000`)

---

## 6. Machine Learning Artifacts & Pipelines

Trained Scikit-Learn model artifacts are located in `data/models/`:
- `champion_1d_forecaster.joblib` (Random Forest, 15.05% Test WAPE, 0.698 MASE)
- `champion_7d_forecaster.joblib` (Ridge, 7.03% Test WAPE, 0.712 MASE)

### Model Pipeline Reproducibility Commands:
```bash
# 1. Data Cleaning & Feature Resampling Pipeline
python scripts/run_ml_preprocessing_pipeline.py

# 2. Train Models & Benchmark Champions
python scripts/train_and_evaluate_models.py

# 3. Execute Batch Waste-Risk Evaluation
python scripts/run_batch_waste_risk_eval.py
```

*Inference Resilience*: If model files are missing or deleted, the inference service automatically catches the exception and falls back to `SeasonalNaive` baseline predictions, ensuring zero API downtime.

---

## 7. Verification & Testing Commands

Execute the regression and build suites to verify platform health:

```bash
# Run backend test suite (168 tests, 100% pass rate)
pytest -q

# Run frontend production build & typecheck (zero errors)
npm --prefix frontend run build

# Run latency benchmark suite
python -m scripts.measure_performance
```

---

## 8. Evaluator Demonstration Summary

Follow the detailed runbook in [`docs/FINAL_DEMO_SCRIPT.md`](docs/FINAL_DEMO_SCRIPT.md):

| Scene | Workflow Demonstrated | Actor / Account | Expected Behavioral Outcome |
| :--- | :--- | :--- | :--- |
| **1. Intake & Expiry** | Add perishable batch lot | `green.grocer@example.com` | Batch lot recorded; item with $\le 3$ days shelf life flagged with 🔴 `CRITICAL` alert; `STOCK_IN` recorded in ledger. |
| **2. Forecast & Risk** | Evaluate SKU waste risk | `green.grocer@example.com` | ML forecaster predicts demand in $0.03\text{ ms}$; Expected Surplus calculated; replenishment suppressed ($0.0\text{ kg}$). |
| **3. Surplus & Matching** | Publish surplus donation | `green.grocer@example.com` | 40 kg published; matching engine filters out non-profits lacking cold storage; top NGO ranked with score breakdown. |
| **4. Claim & Handover** | NGO claims & collects | `foodbank@example.com` | NGO claims 30 kg; donor approves; pickup scheduled prior to expiry; transfer completion triggers atomic `DONATION_DISPATCH` deduction. |
| **5. ESG Sustainability** | Audit environmental impact | `green.grocer@example.com` | Dashboard displays 75.0 kg $CO_2e$ avoided (EPA WARM v15) and 71 meals served; sanitized CSV exported (CWE-1236 safe). |

---

## 9. Known Limitations & Operational Boundaries

1. **SQLite Concurrency**: Local evaluation defaults to SQLite. For multi-node cloud deployments (Kubernetes, AWS ECS), set `DATABASE_URL` to PostgreSQL 15+ to leverage row-level locking (`SELECT ... FOR UPDATE`).
2. **Notification Delivery**: In-app notifications are database-backed and polled via REST. WebSocket or Server-Sent Events (SSE) push delivery is planned for future iterations.
3. **Routing Proximity**: Distance is computed using the spherical Haversine formula (great-circle distance). Dynamic driving travel times using live road traffic APIs (e.g., OpenStreetMap) are planned future work.
4. **Cold-Start SKUs**: Brand new SKUs with $<7$ days of sales history fall back to category average demand.

---

## 10. Troubleshooting Runbook

| Problem / Error | Cause | Resolution |
| :--- | :--- | :--- |
| `alembic: command not found` | Virtual environment is not active. | Activate Python virtual environment (`.\.venv\Scripts\Activate.ps1` or `source .venv/bin/activate`). |
| `FastAPI: 503 Service Unavailable` on `/health/ready` | Database file is inaccessible or locked. | Check filesystem permissions on `waste_management.db` or restart backend process. |
| `Vite: proxy error ECONNREFUSED` | Backend API server is not running on port 8000. | Start Uvicorn backend in Terminal 1 on `127.0.0.1:8000`. |
| `Pickup schedule rejected (400 Bad Request)` | Pickup end time exceeds item expiration date. | Adjust the scheduled pickup window to be prior to the item expiration date (Food Safety Gate). |
| `Transfer completion rejected (400 Bad Request)` | Claim has already been completed. | Transfer is idempotent; physical inventory is already deducted and cannot be deducted twice. |
