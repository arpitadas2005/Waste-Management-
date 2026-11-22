# AI-Powered Food Waste Management Platform — Final Live Demonstration Script

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: Evaluator Demonstration Script & Operator's Runbook  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Target Audience**: Academic Evaluators, Examination Committee, Project Presenters  
**Date**: October 2026  

---

## 1. Demonstration Overview & Setup

This script guides the presenter through an end-to-end live demonstration of the platform. The demonstration exercises the complete lifecycle of perishable inventory: from initial stock intake and FEFO expiration monitoring, to AI demand forecasting, proactive surplus publication, explainable NGO matching, volunteer pickup scheduling, physical stock deduction, and ESG sustainability reporting.

### 1.1 Prerequisites & Startup Commands

Open two terminal windows:

#### Terminal 1: Backend API Service
```bash
# Navigate to project root and activate virtual environment
cd "d:\Waste management"
.\.venv\Scripts\Activate.ps1   # Windows PowerShell
# source .venv/bin/activate    # Linux / macOS

# Ensure database is migrated to head
cd backend && alembic upgrade head && cd ..

# Launch FastAPI backend
python -m uvicorn backend.app.main:app --reload --port 8000 --host 127.0.0.1
```
*Verification*: Open `http://127.0.0.1:8000/health` in browser $\to$ `{"status": "ok", "project": "AI-Powered Food Waste Management Platform"}`.

#### Terminal 2: Frontend Single Page Application
```bash
# Navigate to frontend and start Vite development server
cd "d:\Waste management\frontend"
npm run dev
```
*Verification*: Open `http://localhost:5173` in browser.

---

## 2. Test Personas & Demonstration Accounts

The platform enforces Role-Based Access Control (RBAC). Use these test accounts:

| Persona Role | Organization Name | Tenant Type | Login Email | Demonstration Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Donor Store Manager** | Green Grocer Downtown | Commercial Retailer | `green.grocer@example.com` | Primary donor: creates inventory, reviews ML waste alerts, publishes surplus, reviews claims. |
| **Secondary Donor** | Artisan Bakery Uptown | Commercial Bakery | `artisan.bakery@example.com` | Demonstrates horizontal multi-tenant isolation against Green Grocer. |
| **Recipient NGO Coordinator** | Community Food Bank | Verified Non-Profit | `foodbank@example.com` | Primary recipient: browses matched surplus, claims donations, schedules pickup windows. |

> [!NOTE]
> **Synthetic Data Disclosure**: All store addresses, inventory quantities, and non-profit organization profiles used in this demonstration are synthetically generated for testing and academic evaluation.

---

## 3. Step-by-Step Live Demonstration Script

### Scene 1: Donor Inventory Ingestion & Expiry Monitoring
* **Actor**: Store Manager (`green.grocer@example.com`)
* **Goal**: Demonstrate batch lot tracking, FEFO shelf-life categorization, and double-entry ledger allocation.
1. Navigate to `http://localhost:5173` and log in as the Store Manager.
2. Click the **Inventory** navigation tab.
3. Observe on-hand inventory items:
   - Notice color-coded badges indicating shelf-life urgency:
     - 🔴 **Danger Badge**: Items expiring in $\le 3$ days.
     - 🟡 **Warning Badge**: Items expiring in $\le 7$ days.
     - 🟢 **Normal Badge**: Items expiring in $> 7$ days.
4. Click **+ Add Batch Lot**:
   - Product Name: `Organic Whole Milk 1L`
   - SKU: `SKU_DAIRY_001`
   - Category: `DAIRY`
   - Initial Quantity: `50.0 kg`
   - Unit Cost: `$3.20`
   - Expiration Date: Select date exactly **3 days from today**.
   - Batch Number: `LOT-DEMO-001`
   - Storage Condition: `COLD`
5. Click **Save Batch**:
   - *Expected Result*: The item appears immediately in the inventory grid tagged with a 🔴 **Danger / Expiry Alert** badge ($\le 3$ days).
   - *Behind the Scenes*: An immutable entry is created in `inventory_transactions` with `transaction_type = STOCK_IN`, `quantity_before = 0.0`, `quantity_after = 50.0`.

---

### Scene 2: AI Demand Forecasting & Waste-Risk Evaluation
* **Actor**: Store Manager
* **Goal**: Showcase Scikit-Learn demand forecasting, Expected Surplus calculation, and Smart Replenishment suppression.
1. Click the **Forecasting & Waste-Risk** tab.
2. Select `SKU_DAIRY_001` (*Organic Whole Milk 1L*).
3. The platform executes runtime inference using the trained Scikit-Learn model:
   - *1-Day Ahead Demand*: Displays predicted consumer demand (e.g., $5.2\text{ kg}$).
   - *7-Day Cumulative Demand*: Displays projected weekly demand (e.g., $38.4\text{ kg}$).
   - *Inference Latency*: Sub-millisecond ($0.03\text{ ms}$).
4. Review the automated **Waste-Risk Assessment Card**:
   - Current Stock: `50.0 kg`
   - Days to Expiry: `3 days`
   - Expected Demand over 3 Days: $\approx 15.6\text{ kg}$
   - **Expected Surplus**: $50.0 - 15.6 = 34.4\text{ kg}$
   - **Surplus Ratio**: $\frac{34.4}{50.0} = 68.8\%$
   - **Value at Risk**: $34.4\text{ kg} \times \$3.20/\text{kg} = \$110.08$
   - **Risk Tier**: 🔴 `CRITICAL`
   - **Recommended Action**: `DISPATCH_DONATION_OR_DEEP_MARKDOWN`
5. Review the **Smart Reorder Recommendation**:
   - Reorder Point: Displays safety stock calculation ($Z = 1.65$).
   - **Expiry Risk Suppression Guard**: Because the item has `CRITICAL` risk, the system automatically suppresses replenishment:
     - Recommended Reorder Quantity: **`0.0 kg (Suppressed)`**
     - Rationale: *"Automatic replenishment suppressed to avoid compounding surplus on items nearing expiration."*

---

### Scene 3: Surplus Publishing & Explainable NGO Matching
* **Actor**: Store Manager
* **Goal**: Demonstrate surplus publishing, anti-oversubscription controls, and explainable multi-factor non-profit matching.
1. Click **Publish as Surplus** directly from the Waste-Risk alert card (or navigate to **Surplus Listings** $\to$ **New Listing**):
   - Available Lot: Select `LOT-DEMO-001` (50 kg on hand)
   - Title: `Surplus Organic Whole Milk Lots`
   - Surplus Quantity: `40.0 kg` (retaining 10 kg for expected retail demand)
   - Storage Condition: `COLD` (Cold storage required)
   - Pickup Notes: `Commercial loading dock on 4th Street`
2. Click **Publish Donation**:
   - *Expected Result*: Listing transitions to `AVAILABLE` status. Anti-oversubscription gate verifies $40\text{ kg} \le 50\text{ kg}$ on-hand stock.
3. Click **View Matched NGOs**:
4. The Matching Engine displays ranked recommendations with an **Explainable Score Breakdown**:
   - **Rank 1**: *Community Food Bank* (Overall Score: **94.5 / 100**)
     - ❄️ Cold-Chain Gate: **PASS** (Has verified commercial walk-in refrigeration).
     - 📍 Proximity Score: **38.4 / 40** (Haversine distance: $3.2\text{ km}$).
     - 📦 Category Match Score: **30.0 / 30** (Accepts `DAIRY`).
     - ⏱️ Expiry Urgency Bonus: **16.1 / 20** (Elevated due to 3-day expiry).
     - ⭐ 501(c)(3) Verification: **10.0 / 10** (Accredited non-profit).
   - Point out to evaluators: Non-profits lacking cold storage are filtered out completely, ensuring food safety compliance.

---

### Scene 4: NGO Claim Submission & Pickup Logistics
* **Actor**: Switch perspective to NGO Coordinator (`foodbank@example.com`)
* **Goal**: Showcase non-profit surplus discovery, claim reservation, food-safety pickup scheduling, and physical handover.
1. Log out and log in as the NGO Coordinator (`foodbank@example.com`).
2. Navigate to **Surplus Rescue Marketplace**.
3. Locate the listing `Surplus Organic Whole Milk Lots` from Green Grocer Downtown.
4. Click **Claim Surplus**:
   - Claim Quantity: `30.0 kg` (leaving 10 kg available for other non-profits)
   - Notes: `Volunteer refrigerated van will collect`
5. Click **Submit Claim**:
   - *Expected Result*: Claim enters `SUBMITTED` status. Listing reserved quantity updates: $30\text{ kg}$ `RESERVED`, $10\text{ kg}$ remaining `AVAILABLE`.
6. Switch back to Donor Store Manager (`green.grocer@example.com`):
   - In the **Claim Review Panel**, click **Review Claim** $\to$ Click **Accept & Approve** (`APPROVED`).
7. Click **Schedule Pickup Window**:
   - Pickup Start Time: Tomorrow at `10:00 AM`
   - Pickup End Time: Tomorrow at `12:00 PM`
   - *Food Safety Validation*: Note that attempting to schedule a time past the expiration date is rejected by the system.
   - Status advances to `SCHEDULED`.
8. When volunteer arrives at loading dock:
   - Donor clicks **Mark Ready for Collection** (`READY_FOR_COLLECTION`).
   - Volunteer loads boxes; NGO clicks **Confirm Collection** (`COLLECTED`).
9. Finalize Handover:
   - Donor clicks **Complete Transfer** (`COMPLETED`):
   - *Behind the Scenes*: The system executes an atomic `DONATION_DISPATCH` transaction, permanently deducting 30.0 kg from the physical inventory balance ($50.0 - 30.0 = 20.0\text{ kg}$ remaining).
   - *Idempotency Check*: Attempting to complete the transfer a second time is safely blocked with `400 Bad Request`.

---

### Scene 5: Executive Dashboards & Sustainability Impact
* **Actor**: Store Manager & Sustainability Director
* **Goal**: Demonstrate verified environmental metrics, pure-SVG trend visualizations, and CWE-1236-protected CSV audit exports.
1. Click the **Dashboards & Analytics** navigation tab.
2. Review the **Executive Business Summary**:
   - Total Active Inventory: Reflects updated physical balances.
   - Rescued Surplus: Shows $30.0\text{ kg}$ successfully redirected.
   - Avoided Spoilage Loss: Displays saved valuation.
3. Switch to the **Sustainability & ESG Impact** tab:
   - **Emissions Avoided (EPA WARM v15)**:
     $$30.0\text{ kg rescued} \times 2.5\text{ kg } CO_2e/\text{kg} = \mathbf{75.0\text{ kg } CO_2e}$$
   - **Nutritional Meals Provided (Feeding America)**:
     $$\frac{30.0\text{ kg}}{0.42\text{ kg/meal}} = \mathbf{71\text{ meals}}$$
   - **Equivalency Indicators**:
     - Tree seedlings grown for 10 years: $\approx 3.4\text{ tree equivalents}$.
     - Passenger vehicle miles avoided: $\approx 190.8\text{ miles}$.
4. Review **Interactive Visualizations**:
   - Time-series trend line chart displays daily rescued kilograms.
   - Category distribution bar chart highlights dairy vs produce rescue proportions.
5. Export Audit Report:
   - Click **Download Audit Report (.csv)**.
   - Open or inspect the downloaded file: Explain to evaluators that cells are protected against **Spreadsheet Formula Injection (CWE-1236)** by prepending `'` to formula trigger characters (`=`, `+`, `-`, `@`).

---

## 4. Failure Recovery & Troubleshooting Runbook

| Symptom | Root Cause | Immediate Recovery Action |
| :--- | :--- | :--- |
| **API returns 500 or Connection Refused** | Uvicorn server is not running or crashed. | Check Terminal 1. Restart: `python -m uvicorn backend.app.main:app --reload --port 8000`. |
| **Login fails with 401 Unauthorized** | Database seeded users missing or test DB reset. | Run `alembic upgrade head` in `backend/` and re-seed demo tenants if necessary. |
| **ML Inference shows fallback warning** | Joblib model files missing in `data/models/`. | Run `python scripts/train_and_evaluate_models.py` to regenerate `champion_1d_forecaster.joblib` and `champion_7d_forecaster.joblib`. |
| **Frontend displays network error** | Vite proxy unable to connect to backend on port 8000. | Verify backend is running on `127.0.0.1:8000` and `backend/.env` has `BACKEND_CORS_ORIGINS` enabled. |
| **Pickup Scheduling blocked with 400** | Selected pickup end time is past the item's expiration date. | Adjust the scheduled pickup window to be prior to the item expiration date (Food Safety Gate). |
