---
marp: true
theme: default
paginate: true
header: "AI-Powered Food Waste Management Platform"
footer: "Engineering Capstone & Final Technical Defense | October 2026"
---

# AI-Powered Food Waste Management Platform
### For Surplus Identification & Redistribution Optimization

**Student / Project Presentation**  
**Engineering Capstone Project**  
*Technology Stack: Python 3.11, FastAPI, React 18, TypeScript, Scikit-Learn, SQLAlchemy 2.0*  
*Repository Status: 168/168 Tests Passing (100%), Production Ready*

---

# Slide 2: Problem Statement & Motivation

### The Global & Retail Food Loss Crisis
- **1/3 of Global Food Production** is lost or wasted annually, responsible for **8–10% of global greenhouse gas emissions**.
- **Retail Grocery Dilemma**:
  - Store managers struggle with batch-level visibility; perishable items spoil unseen.
  - Retail replenishment algorithms blindly reorder stock even when current inventory is nearing expiration.
  - Manual donation coordination with non-profits is fragmented, slow, and prone to cold-chain compliance failures.
- **Economic Toll**: Retailers absorb substantial commercial write-offs while nearby food banks face persistent supply shortages.

---

# Slide 3: Project Objectives & Scope

### Transforming Food Waste from Reactive to Predictive
1. **Batch Lot & FEFO Expiry Tracking**: Replace static totals with traceable lot tracking and First-Expired, First-Out alerts.
2. **AI Demand Forecasting**: Multi-horizon machine learning models (1-day ahead & 7-day cumulative) predicting real consumer demand.
3. **Automated Waste-Risk Scoring**: Calculate Expected Surplus (kg) and Value-at-Risk ($) to identify surplus days before spoilage.
4. **Smart Replenishment Suppression**: Automatically block reorders on high-risk items to prevent compound overstocking.
5. **Explainable NGO Marketplace**: Match surplus food with non-profits based on cold-chain safety, proximity, and urgency.
6. **Auditable Logistics & ESG Reporting**: Enforce food-safety pickup windows, execute atomic stock deduction (`DONATION_DISPATCH`), and quantify verified carbon avoidance (EPA WARM v15).

---

# Slide 4: System Architecture

```
┌────────────────────────────────────────────────────────┐
│               React 18 / TypeScript SPA                │
│  [Store Manager Portal]      [NGO Rescue Marketplace]  │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTPS / REST (JWT Auth)
                           ▼
┌────────────────────────────────────────────────────────┐
│                  FastAPI Backend API                   │
│  • Double-Entry Ledger       • ML Inference Service    │
│  • Expiry Monitoring         • NGO Matching Engine     │
│  • Pickup Scheduling         • Sustainability Engine   │
└────────────┬─────────────────────────────┬─────────────┘
             │                             │
             ▼                             ▼
┌──────────────────────────┐  ┌──────────────────────────┐
│   Relational Database    │  │  Trained ML Artifacts    │
│   SQLite / PostgreSQL    │  │  data/models/*.joblib    │
└──────────────────────────┘  └──────────────────────────┘
```

---

# Slide 5: Core Inventory & Expiry Engine

### Batch Lot Precision & Immutable Double-Entry Ledger
- **Traceable Batch Tracking**: SKU catalog, supplier lot numbers, purchase unit costs, storage conditions (`COLD`, `FROZEN`, `AMBIENT`).
- **Double-Entry Accounting**: Every inventory movement creates an immutable transaction in `inventory_transactions` (`quantity_before`, `quantity_after`, signed change, audit reason).
- **FEFO Expiry Classification**:
  - Imminent Expiry ($\le 3$ days): Danger Alert badge.
  - Near Expiry ($\le 7$ days): Warning badge.
- **Bulk CSV Ingestion**: Automated header mapping, unit normalization (`lbs` $\to$ `kg`), and transactional reconciliation.

---

# Slide 6: AI Forecasting & Predictive Waste Risk

### Leakage-Free ML Forecasting & Smart Replenishment
- **27 Predictive Features**: Temporal lags ($t-1, t-7, t-14, t-28$), rolling averages on $shift(1)$ series, stockout indicators, calendar seasonality.
- **Champion Models (Scikit-Learn)**:
  - **1-Day Ahead**: *Random Forest Regressor* (**15.05% Test WAPE**, **MASE 0.698**; 40% error reduction vs Seasonal Naive).
  - **7-Day Cumulative**: *Ridge Regressor* (**7.03% Test WAPE**, **MASE 0.712**).
- **Sub-Millisecond Inference**: **0.03 ms** in-process execution with automatic fallback to baseline if models are offline.
- **Waste-Risk Tiers**: Expected Surplus contrasted against remaining shelf life $\to$ `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
- **Expiry Risk Suppression Guard**: High/Critical risk items automatically set recommended reorder quantity to $0.0$.

---

# Slide 7: Surplus Redistribution & NGO Matching

### Multi-Factor Explainable Matching Algorithm
- **Cold-Chain Safety Gate (Mandatory)**: Filters out non-profits lacking refrigerated storage for dairy, meat, and prepared items.
- **Proximity Score**: Computed using true Haversine distance between donor and NGO coordinates.
- **Category Match Score**: Overlap between listing food type and non-profit accepted categories.
- **Urgency & Verification Bonuses**: Priority weighting for imminent expiration and accredited 501(c)(3) entities.
- **Score Breakdown Transparency**: Evaluators and donors inspect exact mathematical scores for every recommendation.
- **Anti-Oversubscription Control**: Prevents claims exceeding on-hand surplus stock.

---

# Slide 8: Logistics Handover & Sustainability Analytics

### Closed-Loop Handover & Verified ESG Metrics
- **Logistics Milestone Progression**:
  `SUBMITTED` $\to$ `APPROVED` $\to$ `SCHEDULED` $\to$ `READY_FOR_COLLECTION` $\to$ `COLLECTED` $\to$ `COMPLETED`
- **Food Safety Gate**: Pickup window strictly validated $\le$ item expiration date.
- **Atomic Stock Deduction**: Completing transfer executes `DONATION_DISPATCH`, deducting physical inventory with idempotency protection.
- **Verified Environmental Metrics**:
  - **EPA WARM v15**: $2.5\text{ kg } CO_2e\text{ avoided per kg of food rescued}$.
  - **Feeding America**: $0.42\text{ kg of food per nutritional meal served}$.
  - **Equivalents**: Annual tree carbon absorption and passenger vehicle miles avoided.
- **CWE-1236 Defense**: CSV export neutralizes formula injection by prepending `'` to `=,+,-,@`.

---

# Slide 9: Testing Results, Security & Verification

### Rigorous Empirical Validation
- **168 Automated Tests Passing (100% Pass Rate)**:
  - Unit & Integration: 88 tests | ML & Feature Pipeline: 43 tests
  - Security & IDOR: 20 tests | Concurrency & E2E: 17 tests
- **Frontend Production Build**: `tsc && vite build` compiled cleanly in **3.66s** with zero errors.
- **Security Hardening**:
  - Horizontal BOLA/IDOR attacks return `404 Not Found` without information leakage.
  - Role-Based Access Control (RBAC) enforced on all routes.
  - SQL injection neutralized via SQLAlchemy parameterized queries.
- **Live Latency Benchmarks**:
  - Liveness: **4.19 ms** | Database ping: **5.35 ms** | ML Inference: **0.03 ms**

---

# Slide 10: Conclusion & Future Enhancements

### Accomplishments & Roadmap
- **Delivered System**: An end-to-end operational platform connecting commercial inventory management with predictive surplus redistribution.
- **Empirical Rigor**: Zero lookahead leakage, verified double-entry ledgers, and mathematically proven environmental formulas.
- **Current Limitations**:
  - Relies on SQLite for single-node evaluation; PostgreSQL migration ready for cloud clustering.
  - In-app notifications polled via REST; WebSocket push is planned.
  - Cold-start for brand new SKUs with $<7$ days history falls back to category baseline.
- **Future Directions**:
  - Dynamic route optimization for multi-stop NGO volunteer collection routes.
  - Barcode camera scanning integration for rapid dockside volunteer check-in.
