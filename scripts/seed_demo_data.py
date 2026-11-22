"""
Database Seeder for Live Application Demo (Milestone 5, Phase 1).
Idempotently populates standard categories, demo tenants, demo users,
NGO profile, and initial inventory lots with audit ledger records.
"""

from datetime import date, datetime, timedelta, timezone
import json
import sys
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select
from backend.app.db.session import SessionLocal
from backend.app.db.seeds import seed_standard_categories
from backend.app.core.security import get_password_hash
from backend.app.models.tenant import Tenant, BusinessType
from backend.app.models.user import User, UserRole
from backend.app.models.surplus import NgoProfile, OrganizationType
from backend.app.models.inventory import InventoryItem, InventoryStatus
from backend.app.models.transaction import StockTransaction, TransactionType


def seed_demo_database():
    session = SessionLocal()
    try:
        print("[*] 1. Seeding standard food categories...")
        cat_count = seed_standard_categories(session)
        print(f"    -> Standard categories checked/seeded: {cat_count} added.")

        print("[*] 2. Seeding demo tenants...")
        tenants_data = [
            {
                "id": "tenant_green_grocer_01",
                "name": "Green Grocer Downtown",
                "slug": "green-grocer-downtown",
                "business_type": BusinessType.SUPERMARKET.value,
                "contact_email": "green.grocer@example.com",
                "phone": "+1-555-010-1234",
                "address": "100 Market St, San Francisco, CA 94105",
                "is_active": True,
            },
            {
                "id": "tenant_artisan_bakery_02",
                "name": "Artisan Bakery Uptown",
                "slug": "artisan-bakery-uptown",
                "business_type": BusinessType.BAKERY.value,
                "contact_email": "artisan.bakery@example.com",
                "phone": "+1-555-010-5678",
                "address": "450 Mission St, San Francisco, CA 94105",
                "is_active": True,
            },
            {
                "id": "tenant_food_bank_03",
                "name": "Community Food Bank",
                "slug": "community-food-bank",
                "business_type": BusinessType.NGO_RECIPIENT.value,
                "contact_email": "foodbank@example.com",
                "phone": "+1-555-010-9999",
                "address": "789 Howard St, San Francisco, CA 94103",
                "is_active": True,
            },
        ]

        for t_data in tenants_data:
            existing_tenant = session.execute(
                select(Tenant).where(Tenant.slug == t_data["slug"])
            ).scalar_one_or_none()
            if not existing_tenant:
                t = Tenant(**t_data)
                session.add(t)
                session.commit()
                print(f"    -> Seeded tenant: {t_data['name']} ({t_data['slug']})")
            else:
                print(f"    -> Tenant already exists: {t_data['name']}")

        print("[*] 3. Seeding demo users...")
        users_data = [
            {
                "id": "user_green_grocer_manager",
                "email": "green.grocer@example.com",
                "full_name": "Alice Vance (Store Manager)",
                "role": UserRole.STORE_MANAGER.value,
                "tenant_id": "tenant_green_grocer_01",
                "password": "Password123!",
            },
            {
                "id": "user_artisan_bakery_owner",
                "email": "artisan.bakery@example.com",
                "full_name": "Bob Miller (Bakery Owner)",
                "role": UserRole.BUSINESS_OWNER.value,
                "tenant_id": "tenant_artisan_bakery_02",
                "password": "Password123!",
            },
            {
                "id": "user_food_bank_ngo",
                "email": "foodbank@example.com",
                "full_name": "Sarah Jenkins (Food Bank Coordinator)",
                "role": UserRole.RECIPIENT_NGO.value,
                "tenant_id": "tenant_food_bank_03",
                "password": "Password123!",
            },
        ]

        for u_data in users_data:
            existing_user = session.execute(
                select(User).where(User.email == u_data["email"])
            ).scalar_one_or_none()
            if not existing_user:
                u = User(
                    id=u_data["id"],
                    email=u_data["email"],
                    full_name=u_data["full_name"],
                    role=u_data["role"],
                    tenant_id=u_data["tenant_id"],
                    hashed_password=get_password_hash(u_data["password"]),
                    is_active=True,
                )
                session.add(u)
                session.commit()
                print(f"    -> Seeded user: {u_data['email']} ({u_data['role']})")
            else:
                print(f"    -> User already exists: {u_data['email']}")

        print("[*] 4. Seeding NGO Profile for Community Food Bank...")
        existing_profile = session.execute(
            select(NgoProfile).where(NgoProfile.tenant_id == "tenant_food_bank_03")
        ).scalar_one_or_none()
        if not existing_profile:
            profile = NgoProfile(
                id="ngo_prof_food_bank_01",
                tenant_id="tenant_food_bank_03",
                organization_type=OrganizationType.FOOD_BANK.value,
                is_verified=True,
                verification_date=datetime.now(timezone.utc),
                contact_person="Sarah Jenkins",
                contact_phone="+1-555-010-9999",
                contact_email="foodbank@example.com",
                address="789 Howard St, San Francisco, CA 94103",
                latitude=37.7812,
                longitude=-122.4012,
                service_radius_km=25.0,
                accepted_categories=json.dumps([
                    "ALL",
                    "Seafood & Fish",
                    "Dairy & Eggs",
                    "Fresh Meat & Poultry",
                    "Fresh Bakery & Pastries",
                    "Leafy Greens & Soft Produce",
                    "Prepared & Cooked Meals",
                    "cat_dairy_eggs",
                    "cat_meat_poultry",
                    "cat_seafood",
                    "cat_bakery",
                    "cat_prepared_meals",
                    "cat_leafy_greens",
                    "cat_root_produce",
                ]),
                storage_facilities=json.dumps(["AMBIENT", "REFRIGERATED", "FROZEN"]),
                max_capacity_units=1000.0,
                operating_hours="Mon-Sat 08:00-18:00",
            )
            session.add(profile)
            session.commit()
            print("    -> Seeded NGO profile with cold storage capacity.")
        else:
            print("    -> NGO profile already exists.")

        print("[*] 5. Seeding initial perishable inventory lots for Green Grocer...")
        today = date.today()
        items_data = [
            {
                "id": "item_milk_lot_001",
                "tenant_id": "tenant_green_grocer_01",
                "category_id": "cat_dairy_eggs",
                "name": "Organic Whole Milk 1L",
                "sku": "SKU-MILK-001",
                "barcode": "012345678901",
                "current_quantity": 50.0,
                "unit": "liters",
                "cost_per_unit": 3.20,
                "selling_price": 4.80,
                "purchase_date": today - timedelta(days=7),
                "expiry_date": today + timedelta(days=2),
                "batch_number": "LOT-MILK-2026-A",
                "storage_requirement": "REFRIGERATED",
                "storage_location": "Cooler A-3",
                "status": InventoryStatus.ACTIVE.value,
                "is_active": True,
            },
            {
                "id": "item_bread_lot_002",
                "tenant_id": "tenant_green_grocer_01",
                "category_id": "cat_bakery",
                "name": "Fresh Sourdough Bread",
                "sku": "SKU-BREAD-001",
                "barcode": "012345678902",
                "current_quantity": 40.0,
                "unit": "units",
                "cost_per_unit": 2.50,
                "selling_price": 5.50,
                "purchase_date": today - timedelta(days=1),
                "expiry_date": today + timedelta(days=1),
                "batch_number": "LOT-BREAD-2026-B",
                "storage_requirement": "AMBIENT",
                "storage_location": "Bakery Rack 1",
                "status": InventoryStatus.ACTIVE.value,
                "is_active": True,
            },
            {
                "id": "item_berry_lot_003",
                "tenant_id": "tenant_green_grocer_01",
                "category_id": "cat_leafy_greens",
                "name": "Fresh Strawberries 500g",
                "sku": "SKU-BERRY-001",
                "barcode": "012345678903",
                "current_quantity": 30.0,
                "unit": "packs",
                "cost_per_unit": 2.00,
                "selling_price": 4.00,
                "purchase_date": today - timedelta(days=3),
                "expiry_date": today + timedelta(days=2),
                "batch_number": "LOT-BERRY-2026-C",
                "storage_requirement": "REFRIGERATED",
                "storage_location": "Chiller B-1",
                "status": InventoryStatus.ACTIVE.value,
                "is_active": True,
            },
        ]

        for item_info in items_data:
            existing_item = session.execute(
                select(InventoryItem).where(InventoryItem.id == item_info["id"])
            ).scalar_one_or_none()
            if not existing_item:
                item = InventoryItem(**item_info)
                session.add(item)
                session.flush()

                # Add double-entry stock audit transaction
                tx = StockTransaction(
                    id=f"tx_{item_info['id']}_init",
                    tenant_id=item_info["tenant_id"],
                    item_id=item.id,
                    transaction_type=TransactionType.INITIAL_COUNT.value,
                    quantity_change=item_info["current_quantity"],
                    quantity_before=0.0,
                    quantity_after=item_info["current_quantity"],
                    reason="Initial intake inventory lot for demo",
                    reference_type="MANUAL_ENTRY",
                    created_by_user_id="user_green_grocer_manager",
                )
                session.add(tx)
                session.commit()
                print(f"    -> Seeded inventory item: {item_info['name']} ({item_info['current_quantity']} {item_info['unit']})")
            else:
                print(f"    -> Inventory item already exists: {item_info['name']}")

        print("\n[SUCCESS] Demo database seeding completed successfully.")
    except Exception as e:
        session.rollback()
        print(f"\n[ERROR] Seeding failed: {e}", file=sys.stderr)
        raise
    finally:
        session.close()


if __name__ == "__main__":
    seed_demo_database()
