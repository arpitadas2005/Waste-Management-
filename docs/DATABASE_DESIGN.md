# AI-Powered Food Waste Management Platform — Database Design & Schema Specification

**Project**: AI-Powered Food Waste Management Platform for Surplus Identification and Redistribution Optimization  
**Document**: Database Schema & Entity-Relationship Specification  
**Milestone**: Milestone 4 — Final Deployment Preparation, GitHub Verification & Release Readiness  
**Date**: October 2026  

---

## 1. Overview & Data Modeling Principles

The platform's persistence architecture is designed around strict relational integrity, multi-tenant isolation, immutable audit logging, and transactional consistency:

1. **Multi-Tenancy**: Every business enterprise and non-profit organization is modeled as a distinct `Tenant`. Operational tables enforce foreign keys to `tenants.id`.
2. **Immutable Double-Entry Ledger**: The `inventory_transactions` table records every change in physical stock with sequential balances (`quantity_before`, `quantity_after`).
3. **Food Safety Integrity**: Foreign key constraints tie surplus listings directly to inventory items, and pickup schedules to claims, enforcing expiration date bounds.
4. **State Machine Consistency**: Claims and pickup schedules enforce strict enum transitions preventing invalid status leaps or double inventory deduction.

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    TENANTS ||--o{ USERS : "has"
    TENANTS ||--o{ INVENTORY_ITEMS : "owns"
    TENANTS ||--o{ INVENTORY_TRANSACTIONS : "logs"
    TENANTS ||--o{ SURPLUS_LISTINGS : "publishes"
    TENANTS ||--o{ NGO_PROFILES : "associates"
    TENANTS ||--o{ SURPLUS_CLAIMS : "submits_or_receives"
    TENANTS ||--o{ SURPLUS_NOTIFICATIONS : "receives"

    INVENTORY_ITEMS ||--o{ INVENTORY_TRANSACTIONS : "records"
    INVENTORY_ITEMS ||--o{ SURPLUS_LISTINGS : "supplies"
    INVENTORY_ITEMS ||--o{ WASTE_RISK_ASSESSMENTS : "evaluated_by"
    INVENTORY_ITEMS ||--o{ SMART_REORDERS : "replenished_by"

    SURPLUS_LISTINGS ||--o{ SURPLUS_CLAIMS : "reserved_by"
    SURPLUS_CLAIMS ||--o{ PICKUP_SCHEDULES : "scheduled_with"

    TENANTS {
        int id PK
        string name
        string tenant_type
        boolean is_active
        datetime created_at
    }

    USERS {
        int id PK
        int tenant_id FK
        string email UK
        string hashed_password
        string role
        boolean is_active
    }

    INVENTORY_ITEMS {
        int id PK
        int tenant_id FK
        string sku_id
        string product_name
        string category
        float current_quantity
        string unit
        date expiry_date
        string batch_number
        float unit_cost
        string storage_condition
    }

    INVENTORY_TRANSACTIONS {
        int id PK
        int tenant_id FK
        int item_id FK
        string transaction_type
        float quantity_change
        float quantity_before
        float quantity_after
        string reason
        datetime timestamp
    }

    SURPLUS_LISTINGS {
        int id PK
        int tenant_id FK
        int item_id FK
        string title
        float total_quantity
        float available_quantity
        float reserved_quantity
        date expiry_date
        string status
        string storage_condition
    }

    NGO_PROFILES {
        int id PK
        int tenant_id FK
        string organization_name
        string registration_number
        boolean is_verified
        boolean has_cold_storage
        float latitude
        float longitude
        string accepted_categories
    }

    SURPLUS_CLAIMS {
        int id PK
        int listing_id FK
        int donor_tenant_id FK
        int ngo_tenant_id FK
        float claimed_quantity
        string status
        string review_notes
    }

    PICKUP_SCHEDULES {
        int id PK
        int claim_id FK
        int donor_tenant_id FK
        int ngo_tenant_id FK
        datetime pickup_start_time
        datetime pickup_end_time
        string status
        int rescheduled_count
        string rescheduled_reason
    }

    SURPLUS_NOTIFICATIONS {
        int id PK
        int tenant_id FK
        string notification_type
        string title
        string message
        boolean is_read
        datetime created_at
    }

    WASTE_RISK_ASSESSMENTS {
        int id PK
        int tenant_id FK
        int item_id FK
        float expected_surplus
        float surplus_ratio
        float value_at_risk
        string risk_tier
        string recommended_action
    }

    SMART_REORDERS {
        int id PK
        int tenant_id FK
        int item_id FK
        float recommended_reorder_qty
        float dynamic_safety_stock
        float reorder_point
        boolean is_suppressed
        string suppression_reason
    }
```

---

## 3. Relational Table Schemas

### 3.1 `tenants`
Root organizational boundary for multi-tenant data separation.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique tenant identifier. |
| `name` | `VARCHAR(100)` | Not Null | Business or NGO legal name. |
| `tenant_type` | `VARCHAR(30)` | Not Null | `BUSINESS_DONOR`, `RECIPIENT_NGO`, or `SYSTEM_ADMIN`. |
| `is_active` | `BOOLEAN` | Default True | Administrative active state. |
| `created_at` | `TIMESTAMP` | Default UTC Now | Tenant onboarding timestamp. |

### 3.2 `users`
Authenticated user accounts.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique user identifier. |
| `tenant_id` | `INTEGER` | Foreign Key (`tenants.id`), Not Null | Associated tenant. |
| `email` | `VARCHAR(255)` | Unique, Not Null, Index | Login email address. |
| `hashed_password`| `VARCHAR(255)` | Not Null | Bcrypt hashed credential. |
| `role` | `VARCHAR(50)` | Not Null | `BUSINESS_OWNER`, `STORE_MANAGER`, `RECIPIENT_NGO`, `SYSTEM_ADMIN`. |
| `is_active` | `BOOLEAN` | Default True | User access status. |

### 3.3 `inventory_items`
Physical batch lots in retail store locations.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique inventory item identifier. |
| `tenant_id` | `INTEGER` | Foreign Key (`tenants.id`), Index | Owning business tenant. |
| `sku_id` | `VARCHAR(50)` | Not Null, Index | Stock Keeping Unit code. |
| `product_name` | `VARCHAR(150)` | Not Null | Display name (e.g., Organic Whole Milk). |
| `category` | `VARCHAR(50)` | Not Null, Index | `DAIRY`, `PRODUCE`, `BAKERY`, `MEAT`, `PREPARED`. |
| `current_quantity`| `FLOAT` | Not Null, Check $\ge 0$ | Physical on-hand stock quantity. |
| `unit` | `VARCHAR(20)` | Default `'kg'` | Standardized unit of measure. |
| `expiry_date` | `DATE` | Not Null, Index | Batch shelf-life expiration date. |
| `batch_number` | `VARCHAR(50)` | Not Null | Traceable supplier lot number. |
| `unit_cost` | `FLOAT` | Not Null | Purchase / valuation cost per unit. |
| `storage_condition`| `VARCHAR(30)`| Default `'AMBIENT'` | `COLD`, `FROZEN`, `AMBIENT`. |

### 3.4 `inventory_transactions`
Immutable double-entry inventory audit ledger.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique transaction identifier. |
| `tenant_id` | `INTEGER` | Foreign Key (`tenants.id`), Index | Organization performing action. |
| `item_id` | `INTEGER` | Foreign Key (`inventory_items.id`), Index | Affected physical item lot. |
| `transaction_type`| `VARCHAR(50)`| Not Null | `STOCK_IN`, `STOCK_OUT`, `EXPIRY_REMOVAL`, `MANUAL_ADJUSTMENT`, `DONATION_DISPATCH`. |
| `quantity_change`| `FLOAT` | Not Null | Signed change (+ for intake, - for outflow). |
| `quantity_before`| `FLOAT` | Not Null | Verified balance prior to transaction. |
| `quantity_after` | `FLOAT` | Not Null | Verified balance following transaction. |
| `reason` | `VARCHAR(255)` | Not Null | Mandatory operational audit rationale. |
| `timestamp` | `TIMESTAMP` | Default UTC Now, Index | Execution timestamp. |

### 3.5 `surplus_listings`
Donation marketplace postings for perishable surplus lots.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique listing identifier. |
| `tenant_id` | `INTEGER` | Foreign Key (`tenants.id`), Index | Publishing business tenant. |
| `item_id` | `INTEGER` | Foreign Key (`inventory_items.id`), Index | Source inventory item lot. |
| `title` | `VARCHAR(150)` | Not Null | Listing title. |
| `total_quantity` | `FLOAT` | Not Null | Initial published quantity. |
| `available_quantity`| `FLOAT` | Not Null, Check $\ge 0$ | Unreserved stock open for claims. |
| `reserved_quantity` | `FLOAT` | Not Null, Check $\ge 0$ | Stock allocated to pending claims. |
| `expiry_date` | `DATE` | Not Null, Index | Item expiration date. |
| `status` | `VARCHAR(30)` | Default `'AVAILABLE'`, Index | `AVAILABLE`, `RESERVED`, `CLAIMED`, `COMPLETED`, `CANCELLED`. |
| `storage_condition`| `VARCHAR(30)`| Not Null | Storage requirements (`COLD`, `FROZEN`, `AMBIENT`). |

### 3.6 `surplus_claims`
NGO allocation requests for published surplus listings.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique claim identifier. |
| `listing_id` | `INTEGER` | Foreign Key (`surplus_listings.id`), Index | Claimed surplus listing. |
| `donor_tenant_id`| `INTEGER` | Foreign Key (`tenants.id`), Index | Donor business tenant. |
| `ngo_tenant_id` | `INTEGER` | Foreign Key (`tenants.id`), Index | Requesting NGO tenant. |
| `claimed_quantity`| `FLOAT` | Not Null, Check $> 0$ | Requested donation quantity. |
| `status` | `VARCHAR(30)` | Default `'SUBMITTED'`, Index | `SUBMITTED`, `APPROVED`, `REJECTED`, `SCHEDULED`, `READY_FOR_COLLECTION`, `COLLECTED`, `COMPLETED`, `CANCELLED`. |
| `review_notes` | `TEXT` | Nullable | Donor review comments. |

### 3.7 `pickup_schedules`
Logistics coordination windows for surplus handover.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique pickup schedule identifier. |
| `claim_id` | `INTEGER` | Foreign Key (`surplus_claims.id`), Index | Associated claim. |
| `donor_tenant_id`| `INTEGER` | Foreign Key (`tenants.id`), Index | Donor business tenant. |
| `ngo_tenant_id` | `INTEGER` | Foreign Key (`tenants.id`), Index | Recipient NGO tenant. |
| `pickup_start_time`| `TIMESTAMP`| Not Null, Index | Start of volunteer pickup window. |
| `pickup_end_time` | `TIMESTAMP`| Not Null, Index | End of window (must be $\le$ item expiry). |
| `status` | `VARCHAR(30)` | Default `'SCHEDULED'`, Index | `SCHEDULED`, `READY_FOR_COLLECTION`, `COLLECTED`, `COMPLETED`, `MISSED`, `CANCELLED`. |
| `rescheduled_count`| `INTEGER` | Default `0` | Number of times window was adjusted. |
| `rescheduled_reason`| `VARCHAR(255)`| Nullable | Mandatory rationale for rescheduling. |

---

## 4. Migration History & Linearity

Migrations are version-controlled via Alembic:

```text
[base] 
  ──> 2d0b94e06dc8 (initial_schema: tenants, users, inventory, alerts)
  ──> 671449d6bca3 (waste_risk: waste_risk_assessments, smart_reorders)
  ──> 975dc57ddcf0 (surplus: listings, ngo_profiles, claims, notifications)
  ──> d7ba25360bd9 (head: pickup_schedules table & logistics indexes)
```

---

## 5. Indexing & Concurrency Strategy

1. **Multi-Tenant Filter Indexes**: Composite indexes on `(tenant_id, is_active)` and `(tenant_id, status)` prevent full table scans on multi-tenant queries.
2. **FEFO Expiration Sorting**: Index on `(tenant_id, expiry_date ASC)` ensures $O(\log N)$ retrieval for imminent expiration alerts.
3. **Logistics Window Overlap**: Index on `(pickup_start_time, pickup_end_time)` accelerates schedule conflict detection.
4. **Race Condition Prevention**: Concurrent surplus claims utilize transactional row locking (`SELECT ... FOR UPDATE` in PostgreSQL / serialized transactions in SQLite) to guarantee available quantities cannot fall below zero.
