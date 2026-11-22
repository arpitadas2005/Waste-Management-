# AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization

[![Test Suite](https://img.shields.io/badge/pytest-177%20passed%20(100%25)-brightgreen.svg)](backend/tests/)
[![CI Pipeline](https://github.com/arpitadas2005/Waste-Management-/actions/workflows/ci.yml/badge.svg)](https://github.com/arpitadas2005/Waste-Management-/actions/workflows/ci.yml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688.svg?logo=fastapi)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.11%2B-blue.svg?logo=python)](https://python.org)
[![React](https://img.shields.io/badge/React-18.3-61DAFB.svg?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6.svg?logo=typescript)](https://www.typescriptlang.org)
[![Alembic](https://img.shields.io/badge/Alembic-head%20(d7ba25360bd9)-orange.svg)](backend/migrations/)
[![Security Audit](https://img.shields.io/badge/Security-CWE--1236%20%26%20IDOR%20Protected-success.svg)](docs/SECURITY_VALIDATION_REPORT.md)

---

## 1. Project Overview

The **AI-Powered Food Waste Management Platform** is a full-stack, enterprise-grade distributed platform designed to eradicate retail grocery and food business surplus waste before spoilage occurs.

By combining real-time inventory lot tracking (First-Expired, First-Out — FEFO) with supervised machine learning time-series demand forecasting, the platform proactively detects overstock risk, alerts store managers, suppresses wasteful auto-replenishments, and automatically publishes expiring surplus to an explainable NGO redistribution marketplace for volunteer rescue and community meal donation.

---

## 2. Problem Statement

Retail food loss accounts for hundreds of billions of dollars in commercial write-offs and gigatons of greenhouse gas emissions annually. This crisis stems from:
1. **Blind Overstocking**: Inability to forecast exact customer demand over short perishable shelf-life windows.
2. **Delayed Surplus Identification**: Food is marked down or donated only hours before spoilage, making logistical rescue impossible.
3. **Compounding Replenishment Errors**: Automated inventory replenishment continues to order new inventory even when store shelves hold lots at critical waste risk.
4. **Logistics & Safety Friction**: Manual coordination, cold-chain compliance doubts, and lack of volunteer scheduling hinder partnerships between grocery donors and community non-profits.

---

## 3. Objectives & Project Scope

- **Batch-Level Inventory Tracking**: Maintain traceable lot numbers, expiration dates, and physical quantities via an immutable double-entry ledger.
- **Multi-Horizon ML Forecasting**: Predict next-day demand ($\hat{y}_{t+1}$) and 7-day cumulative consumption ($\hat{Y}_{t,7}$) with zero lookahead leakage.
- **Predictive Waste-Risk Scoring**: Categorize perishable inventory into explainable risk tiers (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) and suppress unnecessary replenishments.
- **Explainable NGO Marketplace**: Match surplus food with verified non-profits based on cold-chain safety gates, true Haversine distance, and expiration urgency.
- **Closed-Loop Logistics & Handover**: Enforce food-safety pickup windows ($\le$ item expiry) and execute atomic stock deductions (`DONATION_DISPATCH`).
- **Verified Environmental & ESG Reporting**: Quantify carbon emissions avoided (EPA WARM v15), meals served (Feeding America), and produce CWE-1236-protected audit exports.

---

## 4. Main Features Actually Implemented & Verified

| Feature Domain | Implemented Capabilities | Verification Status |
| :--- | :--- | :---: |
| **Inventory Management** | Batch lots, SKU catalog, manual adjustments with audit codes, double-entry ledger | **VERIFIED (13 tests)** |
| **Expiry Alerts & FEFO** | Imminent expiry classification ($\le 3$d, $\le 7$d), configurable tenant thresholds | **VERIFIED (9 tests)** |
| **CSV Ingestion Engine** | Automated header mapping, unit normalization (`lbs` $\to$ `kg`), transaction validation | **VERIFIED (7 tests)** |
| **AI Demand Forecasting** | Scikit-Learn Random Forest (1d ahead) & Ridge (7d cumulative), fallback baseline | **VERIFIED (11 tests)** |
| **Waste-Risk Scoring** | Expected surplus (kg), Value-at-Risk ($), 4 explainable risk tiers | **VERIFIED (12 tests)** |
| **Smart Replenishment** | Reorder points with safety stock ($Z=1.65$), Expiry Risk Suppression Guard | **VERIFIED (12 tests)** |
| **Surplus Listings** | Multi-state lifecycle, storage condition tags, food-safety gates, anti-oversubscription | **VERIFIED (14 tests)** |
| **NGO Matching Engine** | Cold-chain gate, Haversine proximity, accepted categories, verification boost | **VERIFIED (14 tests)** |
| **Claims & Logistics** | Scheduling windows, milestone progression, atomic stock deduction (`DONATION_DISPATCH`) | **VERIFIED (11 tests)** |
| **In-App Notifications** | Event-driven alerts for matches, claims, scheduling, rescheduling, and deliveries | **VERIFIED (11 tests)** |
| **Business Dashboard** | Commercial stock, expiring lots, ML high-risk alerts, active surplus, pending pickups | **VERIFIED (8 tests)** |
| **NGO Recipient Portal** | Matched eligible donations, claim allocations, logistics windows, meals served | **VERIFIED (8 tests)** |
| **Sustainability Analytics** | EPA WARM v15 emissions avoidance, Feeding America meals, pure-SVG trend charts, CSV export | **VERIFIED (8 tests)** |
| **Auth & Tenant Isolation** | Stateless JWT authentication, bcrypt hashing, RBAC, strict BOLA/IDOR isolation | **VERIFIED (29 tests)** |
| **Total Automated Suite** | **Comprehensive Full-System Integration & Security Suites** | **177/177 PASSED (100%)** |

---

## 5. System Architecture

```mermaid
graph TD
    Client["Client Web Browser (React 18 + TypeScript + Vite)"] --> Gateway["FastAPI REST Application (/api/v1)"]

    Gateway --> AuthSvc["Authentication & RBAC Service"]
    Gateway --> InvSvc["Inventory & FEFO Service"]
    Gateway --> MLSvc["ML Inference & Waste Risk Service"]
    Gateway --> SurplusSvc["Surplus & Pickup Logistics Service"]
    Gateway --> MatchSvc["Explainable Matching Engine"]
    Gateway --> AnalyticsSvc["Sustainability & Dashboard Analytics"]

    InvSvc --> DB[(Relational Database: SQLite / PostgreSQL)]
    InvSvc --> Ledger[(Double-Entry Ledger: inventory_transactions)]
    MLSvc --> MLModels[(Joblib Model Artifacts: data/models/)]
    SurplusSvc --> DB
    SurplusSvc --> Ledger
    AnalyticsSvc --> DB
```

---

## 6. Technology Stack

- **Backend Framework**: Python 3.11+, FastAPI 0.115+, Pydantic v2, Uvicorn
- **Database & ORM**: SQLAlchemy 2.0, Alembic (Head: `d7ba25360bd9`), SQLite (Dev/Demo), PostgreSQL (Production)
- **Machine Learning**: Scikit-Learn 1.5+, Pandas 2.2+, NumPy 1.26+, SciPy 1.11+, Joblib
- **Frontend SPA**: React 18.3, TypeScript 5.6, Vite 5.4, Lucide Icons, Pure-SVG Charts
- **Security & Cryptography**: Passlib (Bcrypt), Python-Jose (JWT), CWE-1236 CSV Sanitization
- **CI/CD Automation**: GitHub Actions (`.github/workflows/ci.yml`)

---

## 7. Repository Structure

```text
.
├── .github/
│   └── workflows/ci.yml          # GitHub Actions automated CI workflow (Tests, Lint, Build)
├── backend/
│   ├── requirements.txt          # Python runtime dependencies
│   ├── app/
│   │   ├── api/v1/               # REST API endpoints (auth, inventory, surplus, analytics, etc.)
│   │   ├── core/                 # App configuration, security, database session
│   │   ├── db/                   # Database base models and seeding scripts
│   │   ├── ml/                   # ML inference, feature extractor, waste-risk & reorder engine
│   │   ├── models/               # SQLAlchemy declarative ORM models
│   │   ├── schemas/              # Pydantic validation schemas & DTOs
│   │   └── services/             # Core business logic & analytics engine
│   ├── migrations/versions/      # Linear Alembic database migrations
│   └── tests/                    # 19 test suites (177 tests, 100% passing)
├── data/
│   ├── models/                   # Model performance benchmarks & metadata
│   ├── processed/                # Resampled calendar feature grids
│   └── raw/                      # Benchmark transactional histories
├── docs/                         # Comprehensive architectural docs, user guides & viva prep
│   ├── demo-evidence/            # Automated verification evidence logs (JSON)
│   ├── API_DOCUMENTATION.md      # Complete REST API reference
│   ├── DATABASE_DESIGN.md        # Relational schema & entity relationships
│   ├── FINAL_DEMO_SCRIPT.md      # Evaluator demonstration walkthrough
│   ├── KNOWN_ISSUES.md           # Engineering notes & production guidelines
│   └── SYSTEM_ARCHITECTURE.md    # Architecture blueprints & flowcharts
├── frontend/
│   ├── src/                      # React 18 components, hooks, services, types
│   ├── package.json              # Frontend npm dependencies & build scripts
│   ├── tsconfig.json             # TypeScript compiler configuration
│   └── vite.config.ts            # Vite bundler & reverse proxy configuration
├── scripts/                      # ML training, demo verification & smoke testing scripts
├── alembic.ini                   # Alembic database migration configuration
├── pytest.ini                    # Pytest configuration and warning filters
├── .env.example                  # Environment configuration template
├── .gitignore                    # Comprehensive repository gitignore
└── README.md                     # Root project documentation
```

---

## 8. Installation Prerequisites

Ensure the following runtimes are installed on your machine:
- **Python**: 3.10+ (Recommended: 3.11.x or 3.13.x)
- **Node.js**: 18.0.0+ (Recommended: 20.x or 24.x LTS)
- **npm**: 9.0.0+
- **Git**: 2.30+

---

## 9. Quick Start Guide

### Step 1: Environment Setup
1. Copy the environment configuration template:
   ```bash
   cp .env.example .env
   # On Windows Command Prompt: copy .env.example .env
   ```
2. Verify settings in `.env`:
   - `DATABASE_URL`: Defaults to local SQLite (`sqlite:///./waste_management.db`).
   - `SECRET_KEY`: Cryptographic signing key for JWT tokens.
   - `BACKEND_CORS_ORIGINS`: Allowed browser origins (`localhost:3000`, `localhost:5173`).

### Step 2: Backend Dependencies & Database Migrations
```bash
# 1. Create and activate a Python virtual environment
python -m venv .venv
source .venv/bin/activate        # Linux / macOS
.\.venv\Scripts\Activate.ps1     # Windows PowerShell

# 2. Install backend dependencies
pip install -r backend/requirements.txt

# 3. Run database migrations to apply the latest schema
alembic upgrade head
```

### Step 3: Frontend Dependencies
```bash
cd frontend
npm ci
cd ..
```

---

## 10. Running the Application

### Start Backend ASGI Server
```bash
python -m uvicorn backend.app.main:app --reload --port 8000 --host 127.0.0.1
```
- API Base URL: `http://127.0.0.1:8000`
- Interactive OpenAPI Swagger UI: `http://127.0.0.1:8000/docs`
- Redoc API Documentation: `http://127.0.0.1:8000/redoc`

### Start Frontend Dev Server
In a separate terminal:
```bash
cd frontend
npm run dev
```
- Web Application: `http://localhost:5173` (or `http://localhost:3000`)
- Production Build: `npm run build` (outputs optimized bundle to `frontend/dist/`)

---

## 11. Automated Testing & Verification

### Run Full Test Suite (177 Tests)
```bash
pytest -v
```
*Current Result*: **177 passed in 58.91s (100% passing)**

### Run Frontend Typecheck & Build
```bash
cd frontend
npm run build
cd ..
```
*Current Result*: **✓ built in 3.36s (0 errors)**

### Run Live End-to-End System Demo Verification
```bash
python scripts/run_live_demo_verification.py
```
*Current Result*: **30/30 steps passed, 0 failed (1.72s duration)**

---

## 12. Pre-Configured Demo Credentials

The system comes pre-seeded with multi-tenant demo accounts for evaluation:

| Account Type | Email | Password | Role | Assigned Tenant |
| :--- | :--- | :--- | :--- | :--- |
| **Business Donor** | `green.grocer@example.com` | `Password123!` | `STORE_MANAGER` | Green Grocer Downtown |
| **Artisan Bakery** | `artisan.bakery@example.com` | `Password123!` | `STORE_MANAGER` | Artisan Bakery Uptown |
| **Recipient NGO** | `foodbank@example.com` | `Password123!` | `RECIPIENT_NGO` | Community Food Bank |

---

## 13. ML Pipeline & Model Training

To reproduce feature engineering, model training, and baseline benchmarking:
```bash
# 1. Run Data Cleaning & Feature Resampling Pipeline
python scripts/run_ml_preprocessing_pipeline.py

# 2. Train Candidate Models & Benchmark Champions
python scripts/train_and_evaluate_models.py

# 3. Execute Batch Waste-Risk Assessment Evaluation
python scripts/run_batch_waste_risk_eval.py
```

*Champion Forecasting Models*:
- **1-Day Ahead**: Random Forest Regressor (15.05% Test WAPE)
- **7-Day Cumulative**: Ridge Regressor (7.03% Test WAPE)
- **Statistical Fallback**: Automatic Seasonal-Naive fallback if model files are absent.

---

## 14. GitHub Actions CI/CD Pipeline

The project includes automated CI (`.github/workflows/ci.yml`) that validates every commit and pull request on `main`, `master`, and `Infosys` branches:
- **Backend Job**: Sets up Python 3.11, installs dependencies, verifies Alembic migrations from scratch, and runs the entire 177-test suite.
- **Frontend Job**: Sets up Node.js 20, runs `npm ci`, checks TypeScript types (`tsc`), and builds production Vite assets (`vite build`).

---

## 15. Security & Tenant Isolation

- **Tenant Boundary Defense**: Every request validates tenant claims via JWT tokens. Cross-tenant item lookups or claims strictly return `404 Not Found` (BOLA/IDOR protection).
- **Role-Based Access Control (RBAC)**: Recipient NGOs are prohibited from modifying commercial inventory (`403 Forbidden`).
- **CSV Formula Injection Prevention**: Export endpoints sanitize untrusted inputs against spreadsheet macro execution (CWE-1236).
- **Secret Isolation**: All credentials, tokens, and DB connection strings are isolated in environment variables.

---

## 16. Technical Documentation Index

For in-depth architectural and evaluator documentation, refer to the [`docs/`](docs/) directory:
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — Unified REST API endpoint guide.
- [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) — Schema specifications and entity relationships.
- [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md) — Complete system architecture diagrams.
- [`docs/ML_PIPELINE.md`](docs/ML_PIPELINE.md) — Machine learning model formulations and evaluation.
- [`docs/FINAL_DEMO_SCRIPT.md`](docs/FINAL_DEMO_SCRIPT.md) — Step-by-step evaluator demo walkthrough.
- [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md) — Test suites, mocking strategies, and security validation.
- [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) — Known technical characteristics and cloud scaling notes.
- [`docs/VIVA_QUESTIONS.md`](docs/VIVA_QUESTIONS.md) — Evaluator defense and viva preparation guide.

---

## 17. Ethical AI & Synthetic Data Disclosure

All demonstration datasets (customer transactions, supplier catalogs, store addresses) were synthetically generated using realistic retail statistical distributions to protect commercial confidentiality and personal privacy.
