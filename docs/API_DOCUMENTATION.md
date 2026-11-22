# AI-Powered Food Waste Management Platform — REST API Specification

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: Unified REST API Specification (Version 1.0)  
**Base URL**: `/api/v1`  
**Date**: October 2026  

---

## 1. General Principles & Conventions

- **Protocol**: HTTP/1.1 or HTTP/2 over TLS (HTTPS).
- **Format**: JSON (`Content-Type: application/json; charset=utf-8`).
- **Authentication**: Bearer Token in `Authorization` header: `Authorization: Bearer <jwt_access_token>`.
- **Tracing Header**: Every response returns `X-Request-ID: req_<hex>` for distributed tracing and audit correlation.

### Standard Success Envelope
```json
{
  "success": true,
  "data": { ... }
}
```

### Standard Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Detailed error message describing failure reason",
    "details": null,
    "request_id": "req_a1b2c3d4e5f6"
  }
}
```

---

## 2. Authentication Endpoints

### 2.1 Login & Obtain Access Token
* **Endpoint**: `POST /api/v1/auth/login`
* **Access**: Public
* **Request Body**:
  ```json
  {
    "email": "green.grocer@example.com",
    "password": "Password123!"
  }
  ```
* **Response (`200 OK`)**:
  ```json
  {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "bearer",
    "expires_in": 1800,
    "user": {
      "id": 1,
      "email": "green.grocer@example.com",
      "role": "STORE_MANAGER",
      "tenant_id": 1
    }
  }
  ```

### 2.2 Get Current User Identity
* **Endpoint**: `GET /api/v1/auth/me`
* **Access**: Authenticated

---

## 3. Inventory Management Endpoints

### 3.1 List Inventory Lots
* **Endpoint**: `GET /api/v1/inventory`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Query Parameters**:
  - `page` (default 1), `limit` (default 20), `category` (optional), `expiring_within_days` (optional)
* **Response (`200 OK`)**:
  ```json
  {
    "items": [
      {
        "id": 10,
        "sku_id": "SKU_DAIRY_001",
        "product_name": "Organic Whole Milk 1L",
        "category": "DAIRY",
        "current_quantity": 50.0,
        "unit": "kg",
        "expiry_date": "2026-10-30",
        "batch_number": "LOT-2026-MILK-01",
        "unit_cost": 3.20,
        "storage_condition": "COLD"
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 20
  }
  ```

### 3.2 Create New Inventory Lot
* **Endpoint**: `POST /api/v1/inventory`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Request Body**:
  ```json
  {
    "sku_id": "SKU_DAIRY_001",
    "product_name": "Organic Whole Milk 1L",
    "category": "DAIRY",
    "initial_quantity": 50.0,
    "unit": "kg",
    "expiry_date": "2026-10-30",
    "batch_number": "LOT-2026-MILK-01",
    "unit_cost": 3.20,
    "storage_condition": "COLD"
  }
  ```

### 3.3 Manual Stock Adjustment
* **Endpoint**: `POST /api/v1/inventory/{id}/adjust`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Request Body**:
  ```json
  {
    "quantity_change": -5.0,
    "reason": "Damaged container during restocking",
    "transaction_type": "MANUAL_ADJUSTMENT"
  }
  ```

### 3.4 Bulk CSV Ingestion
* **Endpoint**: `POST /api/v1/inventory/upload-csv`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Content-Type**: `multipart/form-data` (file parameter: `file`)

---

## 4. Expiry Tracking & Alerts

### 4.1 Expiry Summary & Danger Tiers
* **Endpoint**: `GET /api/v1/expiry/summary`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Response (`200 OK`)**:
  ```json
  {
    "total_expiring_items": 4,
    "critical_count": 1,
    "warning_count": 3,
    "items": [
      {
        "item_id": 10,
        "sku_id": "SKU_DAIRY_001",
        "product_name": "Organic Whole Milk 1L",
        "days_to_expiry": 3,
        "urgency": "CRITICAL"
      }
    ]
  }
  ```

---

## 5. AI Demand Forecasting & Waste Risk

### 5.1 ML Service Health Probe
* **Endpoint**: `GET /api/v1/forecasts/health`
* **Access**: Public / Authenticated
* **Response (`200 OK`)**:
  ```json
  {
    "status": "healthy",
    "models": {
      "model_1d_loaded": true,
      "model_7d_loaded": true
    },
    "champion_1d": "RandomForest_1d",
    "champion_7d": "Ridge_7d"
  }
  ```

### 5.2 SKU Demand Forecast
* **Endpoint**: `POST /api/v1/forecasts/sku/{sku_id}`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Response (`200 OK`)**:
  ```json
  {
    "sku_id": "SKU_DAIRY_001",
    "forecast_horizon_days": 7,
    "predictions": [
      {"day": 1, "predicted_demand": 5.2, "unit": "kg"},
      {"day": 7, "cumulative_demand": 38.4, "unit": "kg"}
    ],
    "model_used": "RandomForest_1d"
  }
  ```

### 5.3 Waste-Risk Assessment
* **Endpoint**: `POST /api/v1/waste-risk/evaluate`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Request Body**:
  ```json
  {
    "sku_id": "SKU_DAIRY_001",
    "current_stock": 50.0,
    "days_to_expiry": 3,
    "unit_cost": 3.20
  }
  ```
* **Response (`200 OK`)**:
  ```json
  {
    "sku_id": "SKU_DAIRY_001",
    "current_stock": 50.0,
    "expected_demand": 15.6,
    "expected_surplus": 34.4,
    "surplus_ratio": 0.688,
    "value_at_risk": 110.08,
    "risk_tier": "CRITICAL",
    "recommended_action": "DISPATCH_DONATION_OR_DEEP_MARKDOWN"
  }
  ```

### 5.4 Smart Reorder Recommendations
* **Endpoint**: `GET /api/v1/forecasts/reorder-recommendations`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`

---

## 6. Surplus Food Listings & NGO Matching

### 6.1 List Surplus Listings
* **Endpoint**: `GET /api/v1/surplus/listings`
* **Access**: Authenticated (`STORE_MANAGER`, `RECIPIENT_NGO`)
* **Query Parameters**: `status`, `category`, `storage_condition`

### 6.2 Publish New Surplus Listing
* **Endpoint**: `POST /api/v1/surplus/listings`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Request Body**:
  ```json
  {
    "item_id": 10,
    "title": "Surplus Organic Whole Milk 1L Lots",
    "total_quantity": 40.0,
    "storage_condition": "COLD",
    "pickup_notes": "Loading dock entrance on 4th Street"
  }
  ```

### 6.3 Explainable NGO Matches for Listing
* **Endpoint**: `GET /api/v1/surplus/listings/{id}/matches`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Response (`200 OK`)**:
  ```json
  {
    "listing_id": 10,
    "matches": [
      {
        "ngo_id": 2,
        "ngo_name": "Community Food Bank",
        "overall_score": 94.5,
        "distance_km": 3.2,
        "has_cold_storage": true,
        "score_breakdown": {
          "proximity_score": 38.4,
          "category_score": 30.0,
          "urgency_score": 16.1,
          "verification_bonus": 10.0
        }
      }
    ]
  }
  ```

---

## 7. Claim Management, Pickup Logistics & Notifications

### 7.1 Submit Surplus Claim
* **Endpoint**: `POST /api/v1/surplus/claims`
* **Access**: `RECIPIENT_NGO`
* **Request Body**:
  ```json
  {
    "listing_id": 10,
    "claimed_quantity": 30.0,
    "notes": "Volunteer van equipped with insulated cooler boxes"
  }
  ```

### 7.2 Donor Review of Claim
* **Endpoint**: `POST /api/v1/surplus/claims/{id}/review`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER`
* **Request Body**:
  ```json
  {
    "action": "ACCEPT",
    "review_notes": "Approved for 30kg collection"
  }
  ```

### 7.3 Schedule Logistics Window
* **Endpoint**: `POST /api/v1/surplus/claims/{id}/schedule`
* **Access**: `RECIPIENT_NGO`, `STORE_MANAGER`
* **Request Body**:
  ```json
  {
    "pickup_start_time": "2026-10-29T10:00:00Z",
    "pickup_end_time": "2026-10-29T12:00:00Z"
  }
  ```

### 7.4 Milestone Transitions
- `POST /api/v1/surplus/claims/{id}/ready` $\to$ Marks `READY_FOR_COLLECTION`.
- `POST /api/v1/surplus/claims/{id}/collect` $\to$ Marks `COLLECTED`.
- `POST /api/v1/surplus/claims/{id}/complete` $\to$ Marks `COMPLETED` and executes atomic `DONATION_DISPATCH` stock deduction.

### 7.5 In-App Notifications
* **Endpoint**: `GET /api/v1/surplus/notifications`
* **Endpoint**: `POST /api/v1/surplus/notifications/read-all`

---

## 8. Dashboards & Sustainability Impact Analytics

### 8.1 Business Dashboard Summary
* **Endpoint**: `GET /api/v1/analytics/business/summary`
* **Access**: `STORE_MANAGER`, `BUSINESS_OWNER` (NGO receives `403 Forbidden`)

### 8.2 NGO Recipient Dashboard Summary
* **Endpoint**: `GET /api/v1/analytics/ngo/summary`
* **Access**: `RECIPIENT_NGO`

### 8.3 Sustainability & ESG Impact Metrics
* **Endpoint**: `GET /api/v1/analytics/sustainability`
* **Access**: Authenticated
* **Response (`200 OK`)**:
  ```json
  {
    "total_rescued_kg": 150.0,
    "co2e_avoided_kg": 375.0,
    "meals_served": 357,
    "trees_equivalent": 17.2,
    "passenger_vehicle_miles_avoided": 954.2,
    "methodology": {
      "co2e_factor": "EPA WARM v15 (2.5 kg CO2e / kg food waste)",
      "meal_factor": "Feeding America (0.42 kg / meal)"
    }
  }
  ```

### 8.4 Time-Series Analytics
* **Endpoint**: `GET /api/v1/analytics/time-series`
* **Query Parameters**: `period` (`daily`, `monthly`), `days` (default 30)

### 8.5 CWE-1236-Protected CSV Audit Export
* **Endpoint**: `GET /api/v1/analytics/export/csv`
* **Response**: Streamed `text/csv; charset=utf-8` with `Content-Disposition: attachment; filename="sustainability_audit_report.csv"`. All cells sanitized against formula injection.

---

## 9. System Health Probes

- `GET /health` $\to$ Liveness probe (`200 OK`).
- `GET /health/ready` $\to$ Database connectivity readiness probe (`200 OK` or `503 Service Unavailable`).
