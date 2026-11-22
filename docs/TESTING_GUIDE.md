# AI-Powered Food Waste Management Platform — Testing & Quality Assurance Guide

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: Quality Assurance, Verification & Automated Testing Guide  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Date**: October 2026  

---

## 1. Testing Philosophy & Strategy

Our quality assurance methodology incorporates a multi-tiered testing hierarchy:

1. **Unit Testing**: Tests isolated functions, formulas, and domain rules (e.g., Haversine distance, WAPE calculation, CSV cell sanitization).
2. **Integration Testing**: Validates interaction between REST endpoints, database transactions, double-entry ledgers, and Pydantic validation schemas.
3. **End-to-End User Journey Testing**: Executes continuous cross-functional flows (Workflows A through E) across multi-tenant boundaries.
4. **Security & Penetration Testing**: Actively simulates BOLA/IDOR attacks, role authorization bypasses, SQL injection attempts, and spreadsheet formula injection (CWE-1236).
5. **Concurrency & Race Condition Defense**: Simulates simultaneous surplus claims to verify atomic stock reservation and transfer completion idempotency.
6. **Frontend Static Compilation & Type Checking**: Enforces zero TypeScript compilation warnings and production bundle validation.

---

## 2. Test Suite Execution Instructions

### 2.1 Run the Full Backend Automated Test Suite
From the project root:
```bash
# Run all 168 tests in quiet mode
pytest -q

# Run with verbose output and test names
pytest -v

# Run with execution duration per test
pytest --durations=10
```

### 2.2 Run Specific Test Suites by Domain
```bash
# Core Inventory & Expiry Tests
pytest backend/tests/test_inventory_core.py backend/tests/test_expiry_tracking.py

# Machine Learning & Demand Forecasting Tests
pytest backend/tests/test_ml_pipeline_design.py backend/tests/test_ml_preprocessing_pipeline.py backend/tests/test_ml_forecasting_models.py backend/tests/test_waste_risk_and_forecast_api.py

# Surplus Marketplace & NGO Matching Tests
pytest backend/tests/test_surplus_and_ngo_matching.py backend/tests/test_pickup_scheduling_and_notifications.py

# Security, Multi-Tenant Isolation & IDOR Tests
pytest backend/tests/test_security_and_tenant_isolation.py backend/tests/test_tenant_isolation.py backend/tests/test_auth.py

# Full-System End-to-End Integration Workflows (A through E)
pytest backend/tests/test_full_system_e2e_integration.py

# Concurrency & Database Integrity Tests
pytest backend/tests/test_concurrency_and_database_integrity.py
```

### 2.3 Run Frontend Production Build & Typecheck
```bash
cd frontend
npm run build
cd ..
```
*Expected Result*: `tsc` passes with zero errors, Vite builds static distribution under `frontend/dist/`.

### 2.4 Run Latency & Performance Benchmarks
```bash
python -m scripts.measure_performance
```

---

## 3. Comprehensive Test Suite Directory (168 Tests, 100% Pass Rate)

| Test File | Tests Count | Domain / Focus | Key Test Scenarios |
| :--- | :---: | :--- | :--- |
| [`test_inventory_core.py`](file:///D:/Waste%20management/backend/tests/test_inventory_core.py) | 13 | Core Inventory CRUD & Ledger | Item creation, double-entry ledger allocation, manual adjustments, validation rules. |
| [`test_expiry_tracking.py`](file:///D:/Waste%20management/backend/tests/test_expiry_tracking.py) | 9 | Expiry Monitoring & FEFO | Danger threshold classification ($\le 3$d, $\le 7$d), batch evaluation, alert logs. |
| [`test_csv_ingestion.py`](file:///D:/Waste%20management/backend/tests/test_csv_ingestion.py) | 7 | Data Ingestion Pipeline | Header mapping, unit normalization (`lbs` $\to$ `kg`), invalid row handling, transaction reconciliation. |
| [`test_ml_pipeline_design.py`](file:///D:/Waste%20management/backend/tests/test_ml_pipeline_design.py) | 8 | ML Design & Baseline Logic | Baseline models (Naive, Seasonal Naive, MA), WAPE, MASE metrics, zero-division protection. |
| [`test_ml_preprocessing_pipeline.py`](file:///D:/Waste%20management/backend/tests/test_ml_preprocessing_pipeline.py) | 12 | Feature Engineering & Leakage | 27 predictive features, chronological splitting (70/15/15), scaler isolation, perturbation leakage test. |
| [`test_ml_forecasting_models.py`](file:///D:/Waste%20management/backend/tests/test_ml_forecasting_models.py) | 11 | Model Training & Evaluation | Candidate model training (Ridge, GBDT, RF), non-negative constraints, model serialization roundtrip. |
| [`test_waste_risk_and_forecast_api.py`](file:///D:/Waste%20management/backend/tests/test_waste_risk_and_forecast_api.py) | 12 | Waste Risk & Smart Reorder | Expected surplus calculation, 4 risk tiers, safety stock ($Z=1.65$), Expiry Risk Suppression Guard. |
| [`test_surplus_and_ngo_matching.py`](file:///D:/Waste%20management/backend/tests/test_surplus_and_ngo_matching.py) | 14 | Surplus Listings & Matching | Anti-oversubscription gate, food safety expiry validation, cold-chain gate, Haversine ranking, verification boost. |
| [`test_pickup_scheduling_and_notifications.py`](file:///D:/Waste%20management/backend/tests/test_pickup_scheduling_and_notifications.py) | 11 | Logistics Handover & Alerts | Food safety window limits, reschedule audit rationale, milestone transitions (`SCHEDULED` $\to$ `COMPLETED`), notifications. |
| [`test_analytics_and_dashboards.py`](file:///D:/Waste%20management/backend/tests/test_analytics_and_dashboards.py) | 8 | Dashboards & Sustainability | Business/NGO summaries, EPA WARM v15 carbon avoidance, Feeding America meals, CWE-1236 CSV export sanitization. |
| [`test_security_and_tenant_isolation.py`](file:///D:/Waste%20management/backend/tests/test_security_and_tenant_isolation.py) | 6 | Security Hardening & Penetration | Authentication challenge, RBAC role violations, BOLA/IDOR cross-tenant attacks, SQL injection payloads. |
| [`test_concurrency_and_database_integrity.py`](file:///D:/Waste%20management/backend/tests/test_concurrency_and_database_integrity.py) | 3 | Concurrency & Data Integrity | Concurrent claim race-condition defense, transfer completion idempotency, foreign key cascade cleanup. |
| [`test_full_system_e2e_integration.py`](file:///D:/Waste%20management/backend/tests/test_full_system_e2e_integration.py) | 5 | End-to-End User Journeys | Continuous lifecycle Workflows A, B, C, D, and E executed against isolated database fixtures. |
| [`test_barcode_pos.py`](file:///D:/Waste%20management/backend/tests/test_barcode_pos.py) | 10 | POS Integration & Sync | Webhook sync, transaction deduplication, HMAC signature verification. |
| [`test_audit_log_completeness.py`](file:///D:/Waste%20management/backend/tests/test_audit_log_completeness.py) | 4 | Audit Compliance | Verification that all state-changing operations create typed immutable audit records. |
| [`test_auth.py`](file:///D:/Waste%20management/backend/tests/test_auth.py) | 7 | JWT Token Mechanics | Password hashing, token expiration, invalid token rejection, secret key verification. |
| [`test_security.py`](file:///D:/Waste%20management/backend/tests/test_security.py) | 13 | Role-Based Access Controls | Route-level role enforcement (`STORE_MANAGER` vs `RECIPIENT_NGO`). |
| [`test_tenant_isolation.py`](file:///D:/Waste%20management/backend/tests/test_tenant_isolation.py) | 14 | Multi-Tenant Data Boundaries | Horizontal query boundaries across inventory lots, alerts, and settings. |
| **Total Test Count** | **168** | **Full System Coverage** | **168 Passed (100%), 0 Failed, 0 Skipped** |

---

## 4. End-to-End Integration Workflows (Workflows A through E)

The test suite [`test_full_system_e2e_integration.py`](file:///D:/Waste%20management/backend/tests/test_full_system_e2e_integration.py) verifies the five core operational journeys:

```
[ Workflow A: Inventory & Expiry ]
      │  Creates batch lots, validates FEFO shelf-life, verifies double ledger math.
      ▼
[ Workflow B: AI Forecasting & Waste Risk ]
      │  Runs ML inference, calculates expected surplus, asserts CRITICAL risk tier,
      │  confirms smart reorder suppression guard.
      ▼
[ Workflow C: Surplus Publishing & NGO Matching ]
      │  Publishes surplus lot, verifies anti-oversubscription guard, checks cold-chain gate,
      │  calculates Haversine distance, ranks non-profits with score breakdown.
      ▼
[ Workflow D: Claims, Pickup Logistics & Stock Handover ]
      │  NGO claims 30kg, donor approves, schedules window (<= expiry), advances milestones,
      │  confirms physical handover, verifies DONATION_DISPATCH atomic stock deduction.
      ▼
[ Workflow E: Dashboards & Sustainability Impact ]
         Aggregates completed transfers, computes EPA WARM v15 carbon avoidance (75kg CO2e),
         verifies meals served (71 meals), verifies CWE-1236 formula sanitization in CSV export.
```

---

## 5. Security & Attack Simulation Test Specifications

1. **Broken Object-Level Authorization (BOLA/IDOR)**:
   - Tenant B attempts to `GET /api/v1/inventory/{id_of_tenant_a}`, `PATCH /api/v1/inventory/{id_of_tenant_a}`, or `POST /api/v1/surplus/listings/{id_of_tenant_a}/cancel`.
   - *Assertion*: System returns `404 Not Found` rather than `403 Forbidden` to ensure zero information disclosure regarding the existence of Tenant A's private assets.
2. **Spreadsheet Formula Injection (CWE-1236)**:
   - An inventory item or listing is created with payload: `=cmd|' /C calc'!A0` or `@SUM(1+1)*cmd`.
   - The user exports the sustainability audit CSV (`GET /api/v1/analytics/export/csv`).
   - *Assertion*: The export generator prepends a single quote (`'`), ensuring spreadsheet software parses the text as a string literal and blocks external command execution.
3. **SQL Injection**:
   - Attack strings (`' OR '1'='1'`, `'; DROP TABLE inventory_items; --`) injected into query parameters.
   - *Assertion*: Parameterized SQLAlchemy queries safely escape all input characters; zero data modification or injection occurs.
