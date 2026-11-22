# AI-Powered Food Waste Management Platform — Project Overview

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Phase**: Phase 3 — Final Documentation, Project Presentation & Live Demo Preparation  
**Academic Target**: Engineering Capstone & Technical Evaluation  
**Date**: October 2026  

---

## 1. Executive Summary

Food waste represents one of the most critical logistical, economic, and environmental challenges of modern supply chains. Approximately one-third of all food produced globally is lost or wasted, contributing 8–10% of total global greenhouse gas emissions. In the commercial retail grocery sector, fresh and perishable products often spoil on shelves due to inaccurate demand forecasting, poor visibility into batch-level expiration timelines, and fragmented communication with local hunger relief organizations.

The **AI-Powered Food Waste Management Platform** is an enterprise-grade full-stack system designed to solve this crisis. It bridges the gap between commercial grocery inventory management and community food redistribution through proactive machine learning demand forecasting, batch-level First-Expired, First-Out (FEFO) shelf-life tracking, and an explainable surplus redistribution marketplace.

---

## 2. Problem Statement & Motivation

### The Challenge
1. **Perishable Inventory Blind Spots**: Traditional point-of-sale (POS) and Enterprise Resource Planning (ERP) systems track total inventory quantities but frequently fail to maintain granular, batch-level expiration dates and FIFO/FEFO picking policies.
2. **Reactive Waste Management**: Retail managers often identify expiring stock only when it has already spoiled or is within hours of expiration, leaving insufficient time to organize redistribution.
3. **Compound Replenishment Errors**: Standard replenishment algorithms blindly reorder inventory based on static stock thresholds, reordering items that already have high spoilage risk on store shelves.
4. **Redistribution Inefficiencies**: Donating surplus food to non-profits is historically hampered by manual telephone coordination, cold-chain safety compliance concerns, and volunteer logistics mismatches.

### The Solution
Our platform introduces an end-to-end automated pipeline:
- **Batch-Level Inventory Tracking**: Tracks every item batch lot, supplier, expiration date, and transaction via a double-entry ledger.
- **Machine Learning Demand Forecasting**: Forecasts consumer demand across multiple horizons (1-day ahead and 7-day cumulative) using trained Scikit-Learn models.
- **Explainable Waste-Risk Scoring**: Contrasts on-hand stock with forecast demand to identify Expected Surplus (kg) and Value-at-Risk ($) days before spoilage occurs.
- **Smart Replenishment Suppression**: Automatically blocks or adjusts replenishment orders for high-risk perishable items to prevent compounding waste.
- **Explainable NGO Marketplace**: Matches published surplus food with certified local non-profits using an explainable algorithm based on cold-chain safety, Haversine proximity, accepted categories, and shelf-life urgency.
- **Closed-Loop Logistics & ESG Reporting**: Manages pickup windows, executes atomic physical inventory deduction (`DONATION_DISPATCH`), and quantifies environmental impact (EPA WARM v15 carbon avoidance) and community meal delivery (Feeding America).

---

## 3. Project Objectives & Scope

| Objective | Target Scope | Implementation Status |
| :--- | :--- | :---: |
| **O1: Batch-Lot Inventory Tracking** | Full CRUD for inventory lots, FEFO expiration monitoring, manual stock adjustments, double-entry audit ledger. | **VERIFIED** |
| **O2: AI-Powered Demand Forecasting** | Daily SKU-level demand forecasting using machine learning, zero lookahead leakage, multi-horizon predictions. | **VERIFIED** |
| **O3: Predictive Waste Risk & Replenishment**| Algorithmic waste risk classification (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), reorder point calculation with safety stock ($Z=1.65$), and expiry risk suppression guard. | **VERIFIED** |
| **O4: Surplus Listing & Explainable Matching**| Marketplace for surplus food, anti-oversubscription controls, cold-chain safety validation, Haversine distance ranking, and volunteer coordination. | **VERIFIED** |
| **O5: Auditable Logistics & Stock Deduction**| Database-backed pickup scheduling within food safety windows, milestone progression, atomic stock deduction (`DONATION_DISPATCH`) with idempotency. | **VERIFIED** |
| **O6: Executive Dashboards & ESG Impact** | Role-tailored business/NGO dashboards, verified carbon avoidance ($2.5\text{ kg } CO_2e/\text{kg}$), meals served ($0.42\text{ kg/meal}$), SVG trend charts, and CWE-1236-protected CSV export. | **VERIFIED** |

---

## 4. Comprehensive Feature Status Audit Table

The following table reflects the actual codebase implementation status across all modules, verified by automated unit, integration, and security tests:

| Feature Name | Implementation Status | Source Files / API Endpoints | Verification Evidence | Known Limitations |
| :--- | :---: | :--- | :--- | :--- |
| **Batch Lot Inventory Management** | **Implemented & Verified** | [`inventory_service.py`](file:///D:/Waste%20management/backend/app/services/inventory_service.py)<br>`GET /api/v1/inventory`<br>`POST /api/v1/inventory` | 13/13 tests passing in `test_inventory_core.py`; E2E Workflow A passing. | SQLite file lock in local testing; requires PostgreSQL for high-concurrency multi-node production. |
| **Double-Entry Ledger Tracking** | **Implemented & Verified** | [`inventory_service.py`](file:///D:/Waste%20management/backend/app/services/inventory_service.py)<br>`models/inventory.py` | Transaction records (`inventory_transactions`) verified on stock creation, adjustment, and dispatch. | Manual adjustment reasons must match predefined audit codes. |
| **FEFO Expiry Alerts & Categorization** | **Implemented & Verified** | [`expiry_service.py`](file:///D:/Waste%20management/backend/app/services/expiry_service.py)<br>`GET /api/v1/expiry/summary`<br>`POST /api/v1/expiry/evaluate` | 9/9 tests passing in `test_expiry_tracking.py`; threshold tests passing. | Batch background scheduler runs on demand or cron; live WebSocket push alerts are future work. |
| **Bulk CSV Inventory Ingestion** | **Implemented & Verified** | [`csv_service.py`](file:///D:/Waste%20management/backend/app/services/csv_service.py)<br>`POST /api/v1/inventory/upload-csv` | 7/7 tests passing in `test_csv_ingestion.py`; unit conversion (`lbs` $\to$ `kg`) verified. | Maximum file upload size capped at 10 MB in memory buffer. |
| **AI Demand Forecasting Engine** | **Implemented & Verified** | [`inference_service.py`](file:///D:/Waste%20management/backend/app/ml/inference_service.py)<br>`GET /api/v1/forecasts/health`<br>`POST /api/v1/forecasts/sku/{sku_id}` | Random Forest: 15.05% Test WAPE; Ridge: 7.03% Test WAPE; 11/11 tests in `test_ml_forecasting_models.py`. | Cold-start for brand new SKUs with $<7$ days history falls back to `SeasonalNaive` baseline. |
| **Zero-Leakage Feature Pipeline** | **Implemented & Verified** | [`feature_engine.py`](file:///D:/Waste%20management/backend/app/ml/feature_engine.py)<br>`data_cleaner.py` | 12/12 tests passing in `test_ml_preprocessing_pipeline.py`; perturbation test verified. | Rolling statistics require initial 28-day warm-up window. |
| **Waste-Risk Assessment Engine** | **Implemented & Verified** | [`waste_risk_service.py`](file:///D:/Waste%20management/backend/app/ml/waste_risk_service.py)<br>`POST /api/v1/waste-risk/evaluate` | 12/12 tests in `test_waste_risk_and_forecast_api.py`; E2E Workflow B verified. | Unit cost required for monetary Value-at-Risk computation. |
| **Smart Replenishment Suppression** | **Implemented & Verified** | [`smart_reorder_service.py`](file:///D:/Waste%20management/backend/app/ml/smart_reorder_service.py)<br>`GET /api/v1/forecasts/reorder-recommendations` | Verified suppression logic: items with `HIGH`/`CRITICAL` risk return recommended quantity $0.0$. | Assumes normal distribution for lead-time demand variability ($Z=1.65$). |
| **Surplus Food Listings Marketplace** | **Implemented & Verified** | [`surplus_service.py`](file:///D:/Waste%20management/backend/app/services/surplus_service.py)<br>`GET /api/v1/surplus/listings`<br>`POST /api/v1/surplus/listings` | 14/14 tests in `test_surplus_and_ngo_matching.py`; anti-oversubscription verified. | Listing cancellation requires active claim cascade resolution. |
| **Explainable NGO Matching Engine** | **Implemented & Verified** | [`matching_service.py`](file:///D:/Waste%20management/backend/app/services/matching_service.py)<br>`GET /api/v1/surplus/listings/{id}/matches` | Explainable scoring: cold-chain gate, Haversine proximity, categories, urgency bonus, verification bonus. | Real GPS coordinates required for true distance; default distance used if coordinates missing. |
| **Claim Management & Food-Safety Logistics** | **Implemented & Verified** | [`surplus_service.py`](file:///D:/Waste%20management/backend/app/services/surplus_service.py)<br>`POST /api/v1/surplus/claims`<br>`POST /api/v1/surplus/claims/{id}/schedule` | 11/11 tests in `test_pickup_scheduling_and_notifications.py`; food safety gate verified. | Pickup window cannot extend past listing item expiration date. |
| **Atomic Physical Stock Deduction** | **Implemented & Verified** | [`surplus_service.py`](file:///D:/Waste%20management/backend/app/services/surplus_service.py)<br>`POST /api/v1/surplus/claims/{id}/complete` | Tested in `test_concurrency_and_database_integrity.py`; idempotency verified. | Only `COMPLETED` transfers deduct inventory via `DONATION_DISPATCH`. |
| **In-App Notification Center** | **Implemented & Verified** | [`surplus_service.py`](file:///D:/Waste%20management/backend/app/services/surplus_service.py)<br>`GET /api/v1/surplus/notifications`<br>`POST /api/v1/surplus/notifications/read-all` | Notifications dispatched on match, claim, scheduling, and completion; bulk read verified. | Web push and SMS integrations are future enhancements. |
| **Executive Business Dashboard** | **Implemented & Verified** | [`analytics_service.py`](file:///D:/Waste%20management/backend/app/services/analytics_service.py)<br>`GET /api/v1/analytics/business/summary` | 8/8 tests in `test_analytics_and_dashboards.py`; role protection verified (NGO gets 403). | Aggregates data strictly within the authenticated business tenant. |
| **NGO Recipient Portal** | **Implemented & Verified** | [`analytics_service.py`](file:///D:/Waste%20management/backend/app/services/analytics_service.py)<br>`GET /api/v1/analytics/ngo/summary` | Verified in `test_analytics_and_dashboards.py`; tracks available food, claims, meals served. | Requires verified NGO profile associated with tenant. |
| **Sustainability Analytics & ESG Reporting** | **Implemented & Verified** | [`analytics_service.py`](file:///D:/Waste%20management/backend/app/services/analytics_service.py)<br>`GET /api/v1/analytics/sustainability`<br>`GET /api/v1/analytics/time-series` | EPA WARM v15 ($2.5\text{ kg } CO_2e/\text{kg}$) and Feeding America ($0.42\text{ kg/meal}$) formulas verified. | Metrics calculate strictly from completed physical transfers. |
| **CWE-1236 Formula-Injection-Protected CSV Export** | **Implemented & Verified** | [`analytics_service.py`](file:///D:/Waste%20management/backend/app/services/analytics_service.py)<br>`GET /api/v1/analytics/export/csv` | Verified in `test_security_and_tenant_isolation.py`; prepends `'` to dangerous formula triggers. | Client spreadsheet applications display single quote as plaintext character. |
| **Authentication & Multi-Tenant IDOR Defense** | **Implemented & Verified** | [`security.py`](file:///D:/Waste%20management/backend/app/core/security.py)<br>`POST /api/v1/auth/login`<br>`GET /api/v1/auth/me` | 20/20 security tests passing; cross-tenant query attacks return `404 Not Found`. | Token expiration defaults to 30 minutes; refresh token rotation supported. |

---

## 5. Technology Choices & Justification

1. **Python 3.11 & FastAPI**:
   - High asynchronous throughput (`uvloop` / `anyio`).
   - Native integration with Python data science and machine learning ecosystem (`pandas`, `scikit-learn`, `numpy`).
   - Automatic OpenAPI schema generation (`/docs`, `/redoc`) and compile-time type validation via Pydantic v2.
2. **SQLAlchemy 2.0 & Alembic**:
   - Declarative data modeling with strict referential integrity and foreign key constraints.
   - Database-agnostic layer supporting zero-dependency SQLite for evaluation and PostgreSQL for high-scale enterprise deployments.
   - Verified linear migration tracking.
3. **Scikit-Learn Ensemble & Linear Models**:
   - Low-latency in-process inference ($< 0.1\text{ ms}$ latency), eliminating external ML serving cluster overhead.
   - Random Forest Regressor provides strong non-linear pattern recognition with non-negative constraints.
   - Ridge Regressor provides robust, non-overfitting multi-day cumulative forecasting.
4. **React 18 & Vite**:
   - Fast hot-module reloading and optimized static production builds ($< 350\text{ kB}$ total bundle).
   - Component-driven architecture facilitating role-based user experiences (`Store Manager`, `NGO Coordinator`).
   - Pure-SVG charts providing responsive interactive visualizations without heavy charting dependencies.

---

## 6. Target Users & Stakeholders

| Persona | Organization Type | Primary Goals | Key Platform Interactions |
| :--- | :--- | :--- | :--- |
| **Store Manager** | Commercial Supermarket / Grocery Retailer | Prevent product loss, monitor expiry dates, avoid wasteful replenishment, donate surplus quickly. | View inventory FEFO lots, review ML waste-risk alerts, publish surplus lots, review/approve claims, confirm pickup handovers. |
| **NGO Logistics Coordinator** | Certified Food Bank / Community Kitchen | Maximize community meal relief, discover nearby donations, coordinate volunteer pickups. | Browse matched surplus listings, verify cold-chain storage capabilities, claim available donations, schedule collection windows. |
| **Sustainability Director** | Corporate Retailer / Food Enterprise | Quantify ESG performance, reduce carbon footprint, generate corporate social responsibility audits. | Review carbon emissions avoided (EPA WARM v15), track meals provided, export CWE-1236-protected audit CSV reports. |
| **Academic Evaluator** | University / Examination Committee | Verify system architecture, mathematical formulations, test coverage, code quality, and reproducibility. | Execute test suite (`pytest -q`), inspect database migrations, verify ML evaluation metrics, audit security defenses. |
