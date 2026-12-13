"""
Unit and Integration Tests for User Authentication and Identity Verification.
"""

import pytest
from starlette.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.security import get_password_hash
from backend.app.models.tenant import Tenant, BusinessType
from backend.app.models.user import User, UserRole


@pytest.fixture
def auth_fixture(db_session: Session):
    tenant = Tenant(
        id="test_auth_tenant_01",
        name="Auth Test Supermarket",
        slug="auth-test-supermarket",
        business_type=BusinessType.SUPERMARKET.value,
        contact_email="auth@test.example",
        is_active=True,
    )
    user = User(
        id="test_auth_user_01",
        tenant_id=tenant.id,
        email="manager@authtest.example",
        hashed_password=get_password_hash("ValidPassword123!"),
        full_name="Alex Manager",
        role=UserRole.STORE_MANAGER.value,
        is_active=True,
    )
    db_session.add(tenant)
    db_session.add(user)
    db_session.commit()
    return {"tenant": tenant, "user": user}


def test_login_success(client: TestClient, auth_fixture: dict):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "manager@authtest.example", "password": "ValidPassword123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "access_token" in data["data"]
    assert data["data"]["token_type"] == "bearer"
    assert data["data"]["user"]["email"] == "manager@authtest.example"
    assert data["data"]["user"]["role"] == UserRole.STORE_MANAGER.value


def test_login_invalid_password(client: TestClient, auth_fixture: dict):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "manager@authtest.example", "password": "WrongPassword!"},
    )
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False
    assert "Invalid email or password" in data["error"]["message"]


def test_login_unknown_user(client: TestClient):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "unknown@example.com", "password": "AnyPassword123!"},
    )
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False


def test_auth_me_authenticated(client: TestClient, auth_fixture: dict):
    # First login to get token
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "manager@authtest.example", "password": "ValidPassword123!"},
    )
    token = login_resp.json()["data"]["access_token"]

    # Call /api/v1/auth/me
    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["success"] is True
    assert me_data["data"]["user"]["email"] == "manager@authtest.example"
    assert me_data["data"]["tenant"]["slug"] == "auth-test-supermarket"


def test_auth_me_unauthorized(client: TestClient):
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_register_new_business_user_and_tenant(client: TestClient):
    payload = {
        "email": "new.owner@organicmarket.example",
        "password": "StrongPassword2026!",
        "full_name": "Oliver Market",
        "role": UserRole.BUSINESS_OWNER.value,
        "tenant_name": "Organic Harbor Market",
        "business_type": BusinessType.SUPERMARKET.value,
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["success"] is True
    assert "access_token" in data["data"]
    assert data["data"]["user"]["email"] == "new.owner@organicmarket.example"
    assert data["data"]["user"]["role"] == UserRole.BUSINESS_OWNER.value
    assert data["data"]["user"]["tenant_id"] is not None


def test_register_new_ngo_user_and_profile(client: TestClient):
    payload = {
        "email": "shelter.coord@harborrescue.example",
        "password": "StrongPassword2026!",
        "full_name": "Hannah Rescue",
        "role": UserRole.RECIPIENT_NGO.value,
        "tenant_name": "Harbor Food Rescue NGO",
        "business_type": BusinessType.NGO_RECIPIENT.value,
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["success"] is True
    assert data["data"]["user"]["role"] == UserRole.RECIPIENT_NGO.value


def test_register_duplicate_email(client: TestClient, auth_fixture: dict):
    payload = {
        "email": "manager@authtest.example", # already registered in fixture
        "password": "AnotherPassword123!",
        "full_name": "Duplicate User",
        "role": UserRole.STORE_MANAGER.value,
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 409
    data = response.json()
    assert data["success"] is False
    assert "already exists" in data["error"]["message"]


def test_register_weak_password_validation(client: TestClient):
    payload = {
        "email": "short.pwd@example.com",
        "password": "short", # < 8 characters
        "full_name": "Short Pwd",
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422


def test_x_test_user_id_blocked_in_production(
    client: TestClient, auth_fixture: dict, monkeypatch: pytest.MonkeyPatch
):
    from backend.app.core.config import settings

    user = auth_fixture["user"]
    tenant = auth_fixture["tenant"]

    # In production, X-Test-User-Id header MUST be rejected
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    resp = client.get(
        "/api/v1/auth/me",
        headers={"X-Test-User-Id": user.id, "X-Test-Tenant-Id": tenant.id},
    )
    assert resp.status_code == 401

    # Bearer JWT authentication still works in production
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "manager@authtest.example", "password": "ValidPassword123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_resp.status_code == 200

    # In development and testing, X-Test-User-Id header is allowed
    for env_name in ("development", "testing"):
        monkeypatch.setattr(settings, "ENVIRONMENT", env_name)
        allowed_resp = client.get(
            "/api/v1/auth/me",
            headers={"X-Test-User-Id": user.id, "X-Test-Tenant-Id": tenant.id},
        )
        assert allowed_resp.status_code == 200


def test_production_refuses_default_secret_key(monkeypatch: pytest.MonkeyPatch):
    from pydantic import ValidationError
    from backend.app.core.config import DEFAULT_DEV_SECRET_KEY, Settings

    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(ENVIRONMENT="production", SECRET_KEY=DEFAULT_DEV_SECRET_KEY)

    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(ENVIRONMENT="production", _env_file=None)

    prod_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="a-very-strong-production-secret-key-at-least-32-chars",
    )
    assert prod_settings.ENVIRONMENT == "production"


def test_database_url_normalization():
    from backend.app.core.config import Settings

    s1 = Settings(DATABASE_URL="postgres://user:pass@host:5432/dbname")
    assert s1.DATABASE_URL == "postgresql+psycopg://user:pass@host:5432/dbname"

    s2 = Settings(DATABASE_URL="postgresql://user:pass@host:5432/dbname")
    assert s2.DATABASE_URL == "postgresql+psycopg://user:pass@host:5432/dbname"

    s3 = Settings(DATABASE_URL="postgresql+psycopg://user:pass@host:5432/dbname")
    assert s3.DATABASE_URL == "postgresql+psycopg://user:pass@host:5432/dbname"

    s4 = Settings(DATABASE_URL="sqlite:///./waste_management.db")
    assert s4.DATABASE_URL == "sqlite:///./waste_management.db"


def test_forecast_summary_and_item_without_sku(client: TestClient):
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "forecast.tester@example.com",
            "password": "StrongPassword123!",
            "full_name": "Forecast Tester",
            "tenant_name": "Forecast Test Market",
        },
    )
    assert reg_resp.status_code == 201
    token = reg_resp.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create inventory item without SKU
    from datetime import date, timedelta
    today = date.today()
    item_resp = client.post(
        "/api/v1/inventory",
        headers=headers,
        json={
            "name": "Fresh Avocados",
            "category_id": "cat_leafy_greens",
            "initial_quantity": 25.0,
            "unit": "kg",
            "cost_per_unit": 3.5,
            "purchase_date": str(today),
            "expiry_date": str(today + timedelta(days=5)),
            "storage_requirement": "REFRIGERATED",
        },
    )
    assert item_resp.status_code == 201

    summary_resp = client.get("/api/v1/forecasts/summary", headers=headers)
    assert summary_resp.status_code == 200
    summary_data = summary_resp.json()
    assert summary_data["total_skus_tracked"] == 1
    assert summary_data["forecasts"][0]["sku"] == "Fresh Avocados"

    sku_resp = client.get("/api/v1/forecasts/sku/Fresh%20Avocados", headers=headers)
    assert sku_resp.status_code == 200
    assert sku_resp.json()["product_name"] == "Fresh Avocados"

