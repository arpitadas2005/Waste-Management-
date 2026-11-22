# AI-Powered Food Waste Management Platform — System Architecture & Design

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: System Architecture Specification  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Date**: October 2026  

---

## 1. Architectural Principles & Overview

The platform is designed around five foundational architectural principles:
1. **Separation of Concerns**: Clean isolation between Presentation (React SPA), API Routing (FastAPI), Domain Business Logic (Services), Machine Learning Inference (ML Service), and Persistence (SQLAlchemy ORM).
2. **Multi-Tenant Isolation**: Tenant scoping is enforced horizontally at the query level across all entities, preventing Broken Object-Level Authorization (BOLA/IDOR).
3. **Double-Entry Inventory Accounting**: Every inventory movement (creation, adjustment, donation dispatch) creates an immutable transaction entry in `inventory_transactions`.
4. **Zero-Lookahead Temporal Integrity**: Feature engineering pipelines strictly employ `shift(1)` on all lag features and rolling statistics, eliminating data leakage during ML inference.
5. **Fail-Safe Operational Continuity**: If ML model artifacts are offline, the inference service automatically falls back to baseline statistical methods without breaking client workflows.

---

## 2. High-Level System Architecture Diagram

```mermaid
graph TD
    subgraph Client_Layer ["Client Presentation Layer (React 18 + Vite)"]
        UI_StoreMgr["Store Manager Portal\n(Inventory & Expiry FEFO)"]
        UI_Risk["ML Forecasting & Risk\n(Waste-Risk & Reorders)"]
        UI_Surplus["Surplus Marketplace\n(Listings & Matching)"]
        UI_NGO["NGO Recipient Portal\n(Claims & Pickup Logistics)"]
        UI_ESG["Sustainability Dashboard\n(Carbon Avoidance & CSV)"]
    end

    subgraph API_Gateway ["API Gateway & Application Layer (FastAPI)"]
        Router["REST API Router (/api/v1)"]
        AuthMiddleware["JWT Authentication &\nTenant Context Middleware"]
        ErrorHandler["Uniform Exception Handler\n& Request-ID Tracing"]
        CORSMiddleware["CORS Middleware\n(Explicit Origins)"]
    end

    subgraph Service_Layer ["Core Domain Services"]
        InvService["Inventory Service\n(Batch Lots & FEFO)"]
        ExpService["Expiry Service\n(Risk Tiers & Alerts)"]
        MLService["ML Inference & Waste Risk\n(RF 1d & Ridge 7d)"]
        SurplusService["Surplus & Logistics Service\n(Listings, Claims, Pickups)"]
        MatchService["Explainable Matching Engine\n(Cold-Chain, Haversine)"]
        AnalyticsService["Sustainability & Dashboard\n(EPA WARM v15, Meals)"]
    end

    subgraph Persistence_Layer ["Data Persistence & Storage"]
        DB[(Relational Database\nSQLite / PostgreSQL)]
        Ledger[(Double-Entry Ledger\ninventory_transactions)]
        MLModels[(Serialized Joblib Models\ndata/models/)]
    end

    UI_StoreMgr --> Router
    UI_Risk --> Router
    UI_Surplus --> Router
    UI_NGO --> Router
    UI_ESG --> Router

    Router --> AuthMiddleware
    AuthMiddleware --> ErrorHandler
    ErrorHandler --> CORSMiddleware

    CORSMiddleware --> InvService
    CORSMiddleware --> ExpService
    CORSMiddleware --> MLService
    CORSMiddleware --> SurplusService
    CORSMiddleware --> MatchService
    CORSMiddleware --> AnalyticsService

    InvService --> DB
    InvService --> Ledger
    ExpService --> DB
    MLService --> MLModels
    MLService --> DB
    SurplusService --> DB
    SurplusService --> Ledger
    MatchService --> DB
    AnalyticsService --> DB
```

---

## 3. Major User Roles and Workflows

```mermaid
sequenceDiagram
    autonumber
    actor Manager as Store Manager (Donor)
    actor NGO as NGO Coordinator (Recipient)
    participant API as FastAPI Backend
    participant ML as ML & Waste Risk Engine
    participant DB as Relational Database

    %% Workflow 1: Inventory & Waste Risk
    Note over Manager, DB: Phase 1: Inventory Monitoring & Predictive Risk
    Manager->>API: Ingest batch lot (Organic Milk, 50kg, Exp: 3 days)
    API->>DB: Record lot in inventory_items & log inventory_transactions
    Manager->>API: Request SKU Waste-Risk Assessment
    API->>ML: Evaluate forecast demand vs remaining shelf-life
    ML-->>API: Expected Surplus: 40kg, Risk: CRITICAL, Action: DONATE_IMMEDIATELY
    API-->>Manager: Display Waste-Risk Alert & Smart Reorder Suppression

    %% Workflow 2: Surplus Publication & Matching
    Note over Manager, NGO: Phase 2: Surplus Publication & Explainable Matching
    Manager->>API: Publish Surplus Listing (40kg Milk, Cold Storage required)
    API->>DB: Save surplus_listings (status: AVAILABLE)
    Manager->>API: Request NGO Match Recommendations
    API->>DB: Query verified NGOs with cold-chain storage facilities
    API-->>Manager: Return ranked NGOs with Haversine distance & score breakdown

    %% Workflow 3: Claim, Pickup & Stock Deduction
    Note over NGO, DB: Phase 3: Claim Allocation & Physical Handover
    NGO->>API: Submit Surplus Claim (Request: 30kg)
    API->>DB: Atomically reserve 30kg (status: SUBMITTED)
    Manager->>API: Review & Approve Claim (status: APPROVED)
    NGO->>API: Schedule Pickup Window (Validated against item expiry)
    API->>DB: Record pickup_schedules (status: SCHEDULED)
    Manager->>API: Mark Ready for Collection (status: READY_FOR_COLLECTION)
    NGO->>API: Confirm Pickup Collection (status: COLLECTED)
    Manager->>API: Complete Transfer (status: COMPLETED)
    API->>DB: Execute DONATION_DISPATCH (Atomically deduct 30kg from stock)

    %% Workflow 4: Sustainability Impact
    Note over Manager, NGO: Phase 4: Environmental & Community Impact Reporting
    Manager->>API: Fetch Sustainability Dashboard
    API->>DB: Aggregate completed transfers
    API-->>Manager: Rescued: 30kg, CO2e Avoided: 75.0kg, Meals Served: 71 meals
```

---

## 4. Inventory-to-Surplus Redistribution Flow

```mermaid
flowchart TD
    A["Raw Commercial Inventory Lot Received"] --> B["FEFO Expiry Engine Evaluates Shelf-Life"]
    B --> C{"Days to Expiry <= Alert Threshold?"}
    C -- No --> D["Normal Retail Shelf Sales"]
    C -- Yes --> E["Trigger ML Demand Forecaster"]

    E --> F["Compute Expected Demand over Remaining Days"]
    F --> G["Calculate Expected Surplus = Current Stock - Expected Demand"]
    G --> H{"Expected Surplus > 0?"}
    H -- No --> I["Item Projected to Sell Naturally; Reorder Active"]
    H -- Yes --> J["Flag Waste-Risk (CRITICAL / HIGH / MEDIUM)"]

    J --> K["Activate Expiry Risk Suppression Guard (Block Reorders)"]
    K --> L["Store Manager Publishes Surplus Listing"]
    L --> M["Matching Engine Evaluates Registered Non-Profits"]

    M --> N["Enforce Cold-Chain Safety Gate"]
    N --> O["Calculate Haversine Distance & Proximity Score"]
    O --> P["Calculate Category Match & Expiry Urgency Bonus"]
    P --> Q["Rank Eligible NGOs with Explainable Score Breakdown"]

    Q --> R["NGO Submits Surplus Claim"]
    R --> S["Donor Reviews & Approves Claim"]
    S --> T["Schedule Pickup Window (Must be <= Expiry Date)"]
    T --> U["Volunteer Arrives & Collects Food"]
    U --> V["Complete Transfer & Deduct Stock (DONATION_DISPATCH)"]
    V --> W["Update Sustainability ESG Metrics (EPA WARM v15 & Meals)"]
```

---

## 5. Machine Learning Pipeline Architecture

```mermaid
flowchart LR
    subgraph Data_Preparation ["Data Ingestion & Resampling"]
        Raw["Raw Transactions & Daily Sales"] --> Cleaner["Data Cleaner\n(Sign check, unit norm)"]
        Cleaner --> Grid["Continuous Calendar Resampler\n(365-day unbroken grid)"]
    end

    subgraph Feature_Engineering ["Temporal Feature Extraction (Zero Leakage)"]
        Grid --> Targets["Target Builder\n(1d, 7d cumulative)"]
        Grid --> Features["Feature Engine\n(Lags 1,7,14,28, shift 1 rolling, calendar)"]
        Targets --> Splitter["Chronological Splitter\n(Train 70%, Val 15%, Test 15%)"]
        Features --> Splitter
    end

    subgraph Model_Evaluation ["Model Training & Champion Selection"]
        Splitter --> Baselines["Baselines\n(Naive, Seasonal Naive, Mean)"]
        Splitter --> Candidates["Candidates\n(Ridge, GBDT, Random Forest)"]
        Candidates --> Evaluator["Evaluation Engine\n(WAPE, MASE, MAE, RMSE)"]
        Evaluator --> Champion1["Champion 1d: Random Forest\n(15.05% Test WAPE, 0.698 MASE)"]
        Evaluator --> Champion7["Champion 7d: Ridge Regressor\n(7.03% Test WAPE, 0.712 MASE)"]
    end

    subgraph Runtime_Inference ["In-Process Runtime Inference"]
        Champion1 --> InfService["Inference Service\n(In-process, <0.05ms)"]
        Champion7 --> InfService
        InfService --> RiskEngine["Waste-Risk & Smart Reorder Engine"]
    end
```

---

## 6. Claim and Pickup Logistics State Machine

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: NGO submits claim for surplus lot
    SUBMITTED --> REJECTED: Donor rejects claim
    SUBMITTED --> CANCELLED: NGO cancels claim
    SUBMITTED --> APPROVED: Donor accepts claim

    APPROVED --> SCHEDULED: Logistics window scheduled (Validated <= Expiry)
    SCHEDULED --> SCHEDULED: Rescheduled with audit reason
    SCHEDULED --> MISSED: Volunteer no-show flagged
    MISSED --> SCHEDULED: Rescheduled new pickup window

    SCHEDULED --> READY_FOR_COLLECTION: Donor stages donation at loading dock
    READY_FOR_COLLECTION --> COLLECTED: NGO volunteer arrives and loads vehicle
    COLLECTED --> COMPLETED: Physical handover confirmed

    COMPLETED --> [*]: DONATION_DISPATCH logged; stock permanently deducted
    REJECTED --> [*]: Reserved stock released back to listing
    CANCELLED --> [*]: Reserved stock released back to listing
```

---

## 7. Deployment Architecture Diagram

```mermaid
graph TD
    Client["Client Web Browser (HTTPS)"] --> Gateway["Edge Reverse Proxy / Nginx\n(TLS Termination, Security Headers, Port 443)"]

    Gateway -- "/api/*" --> Backend["FastAPI REST Application\n(Uvicorn Workers, Port 8000)"]
    Gateway -- "/assets/*" --> Static["Static Vite Distribution\n(HTML, CSS, JS Chunks)"]

    Backend --> DB[(PostgreSQL Database / SQLite\nRelational Storage)]
    Backend --> MLStorage[(Local Model Artifacts Directory\n./data/models/*.joblib)]

    subgraph Host_Environment ["Docker Container / Host VM"]
        Backend
        Static
        MLStorage
    end
```

---

## 8. Cross-Cutting Concerns

### 8.1 Multi-Tenant Isolation (BOLA/IDOR Defense)
Every database table holding operational data inherits from or explicitly stores `tenant_id`. API request handlers extract the authenticated `tenant_id` directly from the validated JWT token rather than accepting client-supplied tenant query parameters. Cross-tenant access attempts return `404 Not Found` without disclosing record existence.

### 8.2 Double-Entry Inventory Audit Trail
Stock adjustments do not overwrite balance numbers directly. Instead, every modification executes within a database transaction that creates a typed entry in `inventory_transactions` (`STOCK_IN`, `STOCK_OUT`, `EXPIRY_REMOVAL`, `MANUAL_ADJUSTMENT`, `DONATION_DISPATCH`). The resulting balance matches the ledger sum.

### 8.3 Formula Injection Neutralization (CWE-1236)
When exporting sustainability reports to CSV, all string values are passed through `sanitize_csv_cell`. If a cell begins with dangerous execution characters (`=`, `+`, `-`, `@`, `\t`, `\r`), a single quote (`'`) is prepended, ensuring client spreadsheet software renders the cell as literal text rather than an executable DDE macro.
