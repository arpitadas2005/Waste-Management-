# Live Application Demo Runbook
**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document Version**: 1.0.0 (Release Candidate v1.0.0-rc1)  
**Target Milestone**: Milestone 5 — Live Application Demo & End-to-End Workflow Verification  
**Evaluation Date**: October 2026  

---

## 1. Executive Summary & Purpose

This Runbook provides complete, reproducible, and verified operational instructions for starting, demonstrating, and evaluating the **AI-Powered Food Waste Management Platform**. 

All procedures in this document have been validated against the production-grade codebase, database schema migrations, and real ML inference pipelines.

---

## 2. System Architecture & Prerequisites

### 2.1 Software Requirements
- **Python**: 3.11+ (Evaluated on Python 3.13.5 virtualenv)
- **Node.js**: 18.x or 20.x with npm / Vite 5
- **Database**: SQLite 3 with WAL (Write-Ahead Logging) and Foreign Key Pragmas
- **ML Frameworks**: Scikit-Learn, Joblib, Pandas, NumPy

### 2.2 Repository Directory Layout
```
D:\Waste management\
├── backend/
│   ├── app/
│   │   ├── api/v1/         # REST API routers (auth, inventory, surplus, forecasts, etc.)
│   │   ├── core/           # Security (JWT, bcrypt), config, tenant middleware
│   │   ├── db/             # SQLAlchemy session and standard taxonomy seeds
│   │   ├── ml/             # Inference service, risk rules, reorder engine
│   │   ├── models/         # ORM models (tenant, user, inventory, surplus, etc.)
│   │   └── services/       # Core business logic (inventory, matching, surplus, analytics)
│   └── tests/              # 173 automated pytest integration tests
├── frontend/
│   ├── src/                # React 18, TypeScript, pure-SVG interactive charts
│   └── dist/               # Production-compiled single-page application bundle
├── data/
│   ├── models/             # Serialized ML joblib artifacts (champion 1d RF & 7d Ridge)
│   └── synthetic/          # Verified POS transaction training datasets
├── docs/
│   └── demo-evidence/      # Automated demo execution logs and verification evidence
├── scripts/
│   ├── seed_demo_data.py   # Idempotent demo database seeder
│   └── run_live_demo_verification.py # Automated 30-step E2E verification
└── waste_management.db     # Local SQLite database (schema migrated to head)
```

---

## 3. Pre-Flight Setup & Database Seeding

### 3.1 Environment Activation
Open Windows PowerShell and activate the project virtual environment:
```powershell
Set-Location "D:\Waste management"
.\.venv\Scripts\Activate.ps1
```

### 3.2 Idempotent Database Seeding
To populate or refresh standard food taxonomy categories, demo tenants, verified demo user credentials, and initial inventory lots, execute:
```powershell
python scripts/seed_demo_data.py
```

#### Seeded Demonstration Accounts
All accounts are pre-configured with the default password: `Password123!`

| Role | Tenant Organization | Email Address | Password | Operational Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **STORE_MANAGER** | Green Grocer Downtown (`tenant_green_grocer_01`) | `green.grocer@example.com` | `Password123!` | Inventory intake, FEFO tracking, ML forecasting, surplus listing creation, claim review |
| **BUSINESS_OWNER** | Artisan Bakery Uptown (`tenant_artisan_bakery_02`) | `artisan.bakery@example.com` | `Password123!` | Multi-tenant isolation testing, commercial KPI dashboards, financial analytics |
| **RECIPIENT_NGO** | Community Food Bank (`tenant_food_bank_03`) | `foodbank@example.com` | `Password123!` | Surplus browsing, cold-chain matching, claim submission, collection logistics |

---

## 4. Application Startup Procedures

### 4.1 Option A — Unified Full-Stack Server (Recommended for Academic Demos)
Because the FastAPI backend automatically serves the compiled React/TypeScript frontend from `frontend/dist`, you can run the entire platform on a single port:

```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **Web UI & Scanner**: [http://127.0.0.1:8000/](http://127.0.0.1:8000/)
- **Interactive Swagger Docs**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **ReDoc Documentation**: [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)
- **Health Check Endpoint**: [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health)

### 4.2 Option B — Dual Dev Servers (Frontend Hot-Reloading)
In Terminal 1 (Backend API):
```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```
In Terminal 2 (Vite Frontend):
```powershell
cmd /c "npm --prefix frontend run dev"
```
- **Vite Dev Server**: [http://127.0.0.1:5173/](http://127.0.0.1:5173/)

---

## 5. Automated Verification Suite (30-Step E2E Demo)

To execute the entire 5-phase end-to-end verification and capture immutable evidence files in one step:
```powershell
python scripts/run_live_demo_verification.py
```

### Verification Phases Covered:
1. **Phase 1: System Health Probes** (`/health`, `/health/ready`, `/forecasts/health`).
2. **Phase 2: Authentication & Security** (JWT generation, role gating, cross-tenant IDOR prevention).
3. **Phase 3: 12-Step Business Workflow** (Batch intake $\to$ FEFO flag $\to$ ML forecast $\to$ Waste-risk score $\to$ Surplus listing $\to$ NGO matching $\to$ Claim $\to$ Approval $\to$ Pickup logistics $\to$ Handover $\to$ Ledger deduction $\to$ Sustainability KPIs).
4. **Phase 4: NGO Workflow** (Listing discovery, cold-chain gate, notifications, meal analytics).
5. **Phase 5: AI & Analytics Validation** (Model loading, non-negative bounds $\hat{y} \ge 0$, EPA WARM v15 factor $2.5\text{ kg CO}_2\text{e}/\text{kg}$, Feeding America factor $0.42\text{ kg}/\text{meal}$).

All outputs are saved to: `docs/demo-evidence/`.

---

## 6. Manual Browser Walkthrough & Evaluator Script

### Step 1: Login & Identity Inspection
1. Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in your web browser.
2. In the top navigation bar, observe the active Organization Switcher:
   - Select **Green Grocer Downtown** (Business Donor).
3. The dashboard displays commercial KPIs: Active Inventory Lots, Expiring Soon Count, Active Surplus Listings, and Cumulative Carbon Avoided.

### Step 2: Inventory Lot Intake & Barcode Scanning
1. Navigate to the **Inventory** tab.
2. Click **+ Add Item / Batch**.
3. Fill in:
   - Item Name: `Organic Strawberries 500g`
   - Category: `Leafy Greens & Soft Produce`
   - Initial Quantity: `40 packs`
   - Unit Cost: `$2.50` | Selling Price: `$4.50`
   - Expiry Date: Select a date **2 days from today** (triggers immediate shelf-life urgency).
   - Storage Requirement: `REFRIGERATED`
4. Click **Create Inventory Lot**.
5. Observe the new lot appearing at the top with a yellow/red **Expiring Soon** badge.

### Step 3: FEFO Expiry Tracking & Real-Time Alerts
1. Click the **Expiry Alerts** tab.
2. View the tiered breakdown:
   - **Critical (<24h)**: Highlighted in red.
   - **Warning (1-3d)**: Highlighted in amber.
   - **Notice (4-7d)**: Highlighted in blue.
3. Observe the system recommendation: *"Flag for Surplus Donation Redistribution"*.

### Step 4: AI Demand Forecasting & Waste-Risk Scoring
1. Return to the **Inventory** list.
2. Click on the newly created item row to open the **Item Detail & AI Diagnostics Modal**.
3. View the **Multi-Horizon Demand Forecast**:
   - 1-Day Ahead Forecast (Random Forest Regressor).
   - 7-Day Demand Curve (Ridge Regressor with seasonality and lag features).
4. Review the **Waste-Risk Assessment**:
   - Risk Tier: `HIGH` or `CRITICAL`.
   - Expected Surplus Units: Stock remaining minus predicted demand before expiry date.
   - Financial Value at Risk: Immediate dollar loss if left unsold.

### Step 5: Surplus Food Listing & NGO Matching
1. From the item modal or **Surplus Redistribution** tab, click **Create Surplus Listing**.
2. Earmark `30 packs` for donation.
3. Set the pickup address to `100 Market St, Dock 4, San Francisco, CA`.
4. Click **Publish Surplus Listing**.
5. In the **NGO Matching Recommendations** pane, observe the explainable matching algorithm:
   - **Community Food Bank** ranked #1 with a score of **93.5 / 100**.
   - Reasons displayed: *"Equipped with verified refrigeration/cold-storage"*, *"Accepts all food categories"*, *"Proximity: 1.2 km"*.

### Step 6: Recipient NGO Workflow (Claim & Logistics)
1. In the top navigation switcher, switch organization to **Community Food Bank**.
2. The UI instantly updates to the **NGO Dashboard**:
   - Active Eligible Listings: Displays available donations matching cold-chain capabilities.
3. Click on the `Organic Strawberries` listing.
4. Click **Claim Surplus Donation**:
   - Enter Claimed Quantity: `30 packs`.
   - Add note: *"For downtown youth shelter meal preparation."*
   - Submit claim.
5. In the notifications panel (bell icon), observe real-time claim generation events.

### Step 7: Pickup Scheduling, Transfer & Ledger Reconciliation
1. Switch back to **Green Grocer Downtown**.
2. In the **Claims Review** screen, locate the claim from Community Food Bank.
3. Click **Approve Claim**.
4. Schedule pickup window: Set pickup time for tomorrow at 10:00 AM.
5. Click **Mark Ready for Pickup** (Donation packaged in cold containers).
6. Click **Confirm Handover / Complete Transfer**.
7. Confirm that the physical inventory count for Strawberries automatically drops by 30 units in the inventory ledger with audit type `DONATION_DISPATCH`.

### Step 8: Sustainability & Environmental Impact Analytics
1. Navigate to the **Sustainability Analytics** tab.
2. Review the verified impact counters:
   - **Rescued Food Mass**: Displayed in kg and discrete units.
   - **GHG Emissions Avoided**: Calculated via EPA WARM v15 ($2.50\text{ kg CO}_2\text{e}/\text{kg}$).
   - **Meal Equivalents**: Calculated via USDA/Feeding America benchmark ($0.42\text{ kg}/\text{meal}$).
   - **Tree Seedlings Equivalent**: Urban tree seedlings grown for 10 years ($21.77\text{ kg CO}_2/\text{tree}$).
3. Inspect the pure-SVG Category Breakdown and Timeline Trend charts.
4. Click **Export CSV** to download the verified audit trail report.

---

## 7. Troubleshooting & FAQ

### Issue: Port 8000 or 5173 is already in use
```powershell
# Find and terminate process occupying port 8000
Get-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess | Stop-Process -Force
```

### Issue: SQLite database shows locked
Ensure all background worker processes or open SQLite browser sessions are closed, or run:
```powershell
python -c "from backend.app.db.session import engine; engine.dispose()"
```

### Issue: Forecast models fall back to Moving Average
Check the health status at `/api/v1/forecasts/health`. If models are missing, retrain them via:
```powershell
python scripts/train_and_evaluate_models.py
```

---

## 8. Automated Test Suite Execution
To verify the entire suite of 173 backend automated tests:
```powershell
python -m pytest -v
```
All tests must report **173 passed, 0 failed**.
