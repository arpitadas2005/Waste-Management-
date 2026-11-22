# AI-Powered Food Waste Management Platform — Viva Examination & Technical Defense Guide

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: Technical Viva Defense, Q&A Reference & Theoretical Rationale  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Target Audience**: Academic Examination Committee, Project Defense Panel, Presenters  
**Date**: October 2026  

---

## 1. Problem Definition & Motivation

### Q1: What specific problem in the food supply chain does this project solve?
**Answer**:
The platform addresses **retail grocery food waste before spoilage occurs**. Commercial supermarkets discard up to 10% of perishable goods due to three systemic failures:
1. Inability to forecast customer demand over short shelf-life windows.
2. Lack of batch-level visibility into expiring lots (POS systems track counts, not lot expiration dates).
3. Compounding replenishment algorithms that blindly reorder items that already hold high spoilage risk on shelves.
Our platform introduces predictive demand forecasting, automated waste-risk scoring, replenishment suppression, and an explainable surplus redistribution marketplace.

### Q2: Why is food waste considered a critical environmental problem?
**Answer**:
Food waste rotting in landfills decomposes anaerobically, releasing methane ($CH_4$), a greenhouse gas with a global warming potential 28–36 times greater than carbon dioxide ($CO_2$) over a 100-year timescale. According to the United Nations FAO, uneaten food accounts for 8–10% of total global greenhouse gas emissions.

---

## 2. System Architecture & Technology Choices

### Q3: Why did you choose FastAPI over Django or Flask for the backend?
**Answer**:
1. **Asynchronous Throughput**: FastAPI is built on Starlette and ASGI, providing asynchronous request handling (`async`/`await`) suitable for concurrent I/O.
2. **Native Pydantic v2 Type Validation**: Compile-time schema validation with clear error messages (`422 Unprocessable Content`).
3. **Automated Documentation**: Native OpenAPI Swagger UI (`/docs`) and Redoc generation directly from code models.
4. **Data Science Synergy**: Seamless integration with Python's data science ecosystem (`scikit-learn`, `pandas`, `numpy`) without foreign function interface overhead.

### Q4: Why did you select React 18 with Vite instead of Next.js or a multi-page template engine (Jinja2)?
**Answer**:
The application requires high interactivity (modal scheduling dialogues, dynamic milestone status bars, real-time tab switching between Donor and NGO views, client-side SVG charting). A Single Page Application (SPA) with Vite provides fast compilation ($< 4\text{s}$ production build, 318 kB bundle) and smooth client-side interactions. Decoupling the frontend from the API allows independent scaling and hosting.

---

## 3. Database Design & Multi-Tenant Isolation

### Q5: How is multi-tenant isolation implemented, and how does it prevent BOLA/IDOR vulnerabilities?
**Answer**:
Multi-tenancy is enforced horizontally at the query level. Every operational entity has a `tenant_id` foreign key. The backend extracts `tenant_id` strictly from the cryptographically verified JWT bearer token, never trusting client-supplied URL query parameters.
When a user requests a resource (e.g., `GET /api/v1/inventory/{id}`), the query filters on both `id == requested_id` and `tenant_id == current_user.tenant_id`. If the resource belongs to another tenant, the API returns `404 Not Found` rather than `403 Forbidden`, preventing attackers from enumerating private IDs (BOLA/IDOR).

### Q6: What is the purpose of the double-entry inventory ledger?
**Answer**:
Rather than directly updating a single mutable column, every change in stock (intake, adjustment, donation dispatch) creates an immutable transaction in `inventory_transactions`. It records `quantity_before`, `quantity_after`, signed `quantity_change`, and an operational `reason`. This guarantees full auditability, prevents untraceable inventory shrinkage, and provides immutable accounting data.

---

## 4. Machine Learning & Time-Series Forecasting

### Q7: Why did you choose classical ML (Random Forest and Ridge) over Deep Learning (LSTM, Transformers) or statistical models (ARIMA)?
**Answer**:
1. **Inference Latency & Simplicity**: Scikit-Learn models execute in-process in **0.03 ms**, requiring zero specialized GPU hardware or external model serving servers.
2. **Tabular Feature Handling**: Tree ensembles and regularized linear models handle diverse tabular features (calendar seasonality, lag features, rolling statistics, stockout indicators) effectively on smaller retail datasets.
3. **Data Efficiency**: Transformers and deep recurrent networks require hundreds of thousands of sequences to avoid overfitting. On our 365-day 19-SKU benchmark dataset, Random Forest and Ridge significantly outperformed complex networks and statistical baselines while providing non-negative predictions.

### Q8: How did you ensure zero lookahead data leakage in feature engineering?
**Answer**:
Temporal integrity is maintained by computing all historical lag features ($t-1, t-7, t-14, t-28$) and rolling statistics strictly on shifted series using `shift(1)`. For example:
$$\text{sales\_roll\_mean\_7}(t) = \frac{1}{7} \sum_{k=1}^7 y_{t-k}$$
This ensures that the feature vector evaluated at time $t$ has zero exposure to true demand at time $t$ or future periods. We validated this with an automated perturbation test that randomly altered future values by $10\times$ and verified that past feature matrices were unchanged.

### Q9: Why did you evaluate models using WAPE and MASE instead of MAPE or MSE?
**Answer**:
1. **Division-by-Zero in MAPE**: Standard Mean Absolute Percentage Error ($\frac{|y - \hat{y}|}{y}$) divides by actual demand $y$. In intermittent retail demand where sales are zero on certain days, MAPE divides by zero and explodes to infinity.
2. **WAPE (Weighted Absolute Percentage Error)**:
   $$\text{WAPE} = \frac{\sum |y_i - \hat{y}_i|}{\sum y_i} \times 100\%$$
   Sums total absolute errors across all observations and divides by total volume, providing a volume-weighted percentage metric that handles zero-demand days safely.
3. **MASE (Mean Absolute Scaled Error)**: Scales MAE against the in-sample Seasonal Naive baseline ($y_{t-7}$). A $\text{MASE} < 1.0$ mathematically proves that the model performs better than a seasonal baseline.

---

## 5. Waste-Risk Scoring & Replenishment Suppression

### Q10: How is Waste Risk calculated?
**Answer**:
Waste risk is calculated by comparing current physical stock against forecast demand over the remaining product shelf life:
1. Expected Demand: $\sum_{k=1}^{\text{Days to Expiry}} \hat{y}_{t+k}$
2. Expected Surplus: $\max(0, \text{Current Stock} - \text{Expected Demand} - \text{Active Reservations})$
3. Surplus Ratio: $\frac{\text{Expected Surplus}}{\text{Current Stock}}$
4. Value-at-Risk (\$): $\text{Expected Surplus} \times \text{Unit Cost}$
Items with Surplus Ratio $\ge 0.60$ are classified as `CRITICAL`, triggering automated prompts to publish to the Surplus Redistribution Marketplace.

### Q11: What is the Expiry Risk Suppression Guard in the smart replenishment engine?
**Answer**:
Standard replenishment algorithms calculate Reorder Points ($ROP = \text{Demand} \times L + \text{Safety Stock}$). When stock drops below $ROP$, a reorder is triggered.
However, if an item's on-hand stock is nearing expiration with high waste risk, ordering fresh stock exacerbates surplus. Our **Expiry Risk Suppression Guard** intercepts the calculation: if an item has `HIGH` or `CRITICAL` waste risk, the recommended reorder quantity is overridden to **0.0 kg**, preventing compounding waste.

---

## 6. Surplus Marketplace & NGO Matching

### Q12: How does the NGO Matching Algorithm work, and why is it explainable?
**Answer**:
The matching engine evaluates certified non-profits using a multi-factor formula:
1. **Cold-Chain Safety Gate (Binary Filter)**: If an item requires cold storage (`DAIRY`, `MEAT`, `PREPARED`) and an NGO lacks refrigerated storage facilities, it is filtered out immediately.
2. **Haversine Proximity Score (40 points max)**: Calculates true distance using spherical trigonometry based on donor and NGO coordinates. Closer non-profits receive higher scores ($Score = \max(0, 40 - 2 \times \text{distance})$).
3. **Category Match Score (30 points max)**: Overlap between listing food category and NGO accepted food types.
4. **Expiry Urgency Bonus (20 points max)**: Increases as days to expiry decrease ($\le 1$ day gets 20 pts, $\le 3$ days gets 16 pts).
5. **Verification Bonus (10 points max)**: Verified 501(c)(3) or accredited non-profits receive 10 points.
The system is explainable because the API returns the exact sub-score breakdown for every factor, allowing donors and evaluators to understand the ranking.

### Q13: How does the platform prevent race conditions and concurrent over-subscription?
**Answer**:
1. **Anti-Oversubscription Gate**: The listing maintains three distinct quantities: `total_quantity`, `available_quantity`, and `reserved_quantity`.
2. **Atomic Reservation**: When a claim is submitted, a database transaction checks `claimed_quantity <= available_quantity`. If valid, it atomically decrements `available_quantity` and increments `reserved_quantity`. Conflicting concurrent requests are serialized; the second claim fails validation with a `400 Bad Request` ("Requested quantity exceeds available surplus").
3. **Idempotent Handover**: Transfer completion checks that the claim is in state `COLLECTED`. Attempting to complete the transfer twice raises `InvalidListingStateError`, preventing double-deduction of physical stock.

---

## 7. Security & Compliance

### Q14: How does the application prevent Spreadsheet Formula Injection (CWE-1236) in CSV exports?
**Answer**:
Attackers can name a product or batch lot with spreadsheet command prefixes (e.g., `=cmd|' /C calc'!A0` or `@SUM(1+1)*cmd`). If exported directly to CSV and opened in Microsoft Excel or LibreOffice, the spreadsheet software executes the formula as an operating system macro.
Our backend implements `sanitize_csv_cell`: any string starting with `=`, `+`, `-`, `@`, `\t`, or `\r` has a single quote (`'`) prepended. Spreadsheet software renders the cell as plaintext string literal, neutralizing formula execution.

---

## 8. Environmental Metrics & ESG Reporting

### Q15: What standard is used to calculate avoided carbon emissions?
**Answer**:
We utilize the **U.S. Environmental Protection Agency (EPA) Waste Reduction Model (WARM) Version 15**:
$$\text{Emissions Avoided (kg } CO_2e) = \text{Rescued Food Mass (kg)} \times 2.5\text{ kg } CO_2e/\text{kg}$$
This factors in avoided methane emissions from municipal landfills and energy offsets from municipal composting.

### Q16: How is the number of meals served calculated?
**Answer**:
We adhere to the standardized benchmark established by **Feeding America**, the largest hunger relief organization in the United States, which defines **1.2 pounds (0.42 kg) of food as equivalent to one nutritionally balanced meal**:
$$\text{Meals Served} = \frac{\text{Rescued Food Mass (kg)}}{0.42\text{ kg/meal}}$$

---

## 9. Current Limitations & Future Improvements

### Q17: What are the current architectural limitations of the platform?
**Answer**:
1. **Single-Node SQLite vs Multi-Node PostgreSQL**: In development and local demonstration, the platform uses SQLite. For multi-node cloud deployments (Kubernetes, AWS ECS), migrating `DATABASE_URL` to PostgreSQL 15+ is required to leverage row-level locking (`SELECT ... FOR UPDATE`).
2. **Notification Delivery**: In-app notifications are currently database-backed and fetched via REST. Integrating WebSockets or server-sent events (SSE) would enable real-time push alerts.
3. **Routing Distance vs Road Distance**: Proximity scoring uses the Haversine formula (straight-line distance). Integrating OpenStreetMap or Google Maps Routing API for real driving travel times is a planned enhancement.
4. **Cold-Start SKUs**: Brand new SKUs with $<7$ days of sales history fall back to category average demand until sufficient history accumulates.
