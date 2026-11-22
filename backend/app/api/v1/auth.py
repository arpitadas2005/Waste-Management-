"""Authentication API Router for User Login and Profile Verification."""

from datetime import datetime, timezone
import json
import re
from typing import Any, Dict, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_tenant_context
from backend.app.core.config import settings
from backend.app.core.security import create_access_token, get_password_hash, verify_password
from backend.app.core.tenant import TenantContext
from backend.app.db.session import get_db
from backend.app.models.alert import TenantAlertConfig
from backend.app.models.surplus import NgoProfile, OrganizationType
from backend.app.models.tenant import BusinessType, Tenant
from backend.app.models.user import User, UserRole
from backend.app.schemas.common import SuccessEnvelope

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=1)


class RegisterRequest(BaseModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=8, description="Minimum 8 characters")
    full_name: str = Field(..., min_length=2, max_length=255)
    role: str = Field(default=UserRole.STORE_MANAGER.value)
    tenant_name: Optional[str] = Field(default=None, max_length=255)
    business_type: Optional[str] = Field(default=BusinessType.SUPERMARKET.value)


class UserSummary(BaseModel):
    id: str
    tenant_id: Optional[str] = None
    email: str
    full_name: str
    role: str
    created_at: Optional[datetime] = None


class TenantSummary(BaseModel):
    id: str
    name: str
    slug: str
    business_type: str
    timezone: str
    currency: str


class LoginResponseData(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserSummary


class AuthMeResponseData(BaseModel):
    user: UserSummary
    tenant: Optional[TenantSummary] = None


@router.post("/login", response_model=SuccessEnvelope[LoginResponseData])
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticates a user by email and password, returning a signed JWT access token.
    """
    user = db.execute(
        select(User).where(User.email == payload.email, User.is_active == True)
    ).scalar_one_or_none()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Update last login timestamp
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    access_token = create_access_token(
        subject=user.id,
        tenant_id=user.tenant_id,
        role=user.role,
    )

    return SuccessEnvelope(
        data=LoginResponseData(
            access_token=access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserSummary(
                id=user.id,
                tenant_id=user.tenant_id,
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                created_at=user.created_at,
            ),
        )
    )


@router.post(
    "/register",
    response_model=SuccessEnvelope[LoginResponseData],
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """
    Registers a new user account, optionally provisioning an isolated tenant organization.
    """
    clean_email = payload.email.strip().lower()
    existing_user = db.execute(
        select(User).where(User.email == clean_email)
    ).scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"User with email '{clean_email}' already exists.",
        )

    # Validate role
    valid_roles = [r.value for r in UserRole]
    if payload.role not in valid_roles:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid role '{payload.role}'. Must be one of: {', '.join(valid_roles)}",
        )

    tenant_id = None
    if payload.tenant_name:
        slug = re.sub(r"[^a-z0-9]+", "-", payload.tenant_name.lower()).strip("-")
        if not slug:
            slug = f"org-{uuid.uuid4().hex[:8]}"

        tenant = db.execute(select(Tenant).where(Tenant.slug == slug)).scalar_one_or_none()
        if not tenant:
            b_type = payload.business_type or (
                BusinessType.NGO_RECIPIENT.value
                if payload.role == UserRole.RECIPIENT_NGO.value
                else BusinessType.SUPERMARKET.value
            )
            tenant = Tenant(
                id=f"tenant_{uuid.uuid4().hex[:12]}",
                name=payload.tenant_name.strip(),
                slug=slug,
                business_type=b_type,
                contact_email=clean_email,
                timezone="UTC",
                currency="USD",
                is_active=True,
            )
            db.add(tenant)
            db.flush()

            # Configure default alert thresholds
            alert_config = TenantAlertConfig(
                id=f"alert_cfg_{uuid.uuid4().hex[:12]}",
                tenant_id=tenant.id,
                critical_threshold_hours=24,
                warning_threshold_days=3,
                notice_threshold_days=7,
                auto_flag_for_donation=True,
            )
            db.add(alert_config)

            # If NGO, configure default NGO profile
            if (
                payload.role == UserRole.RECIPIENT_NGO.value
                or b_type == BusinessType.NGO_RECIPIENT.value
            ):
                ngo_profile = NgoProfile(
                    id=f"ngo_prof_{uuid.uuid4().hex[:12]}",
                    tenant_id=tenant.id,
                    organization_type=OrganizationType.FOOD_BANK.value,
                    is_verified=True,
                    verification_date=datetime.now(timezone.utc),
                    contact_person=payload.full_name.strip(),
                    contact_phone="+1-555-0199",
                    contact_email=clean_email,
                    address="Primary Distribution Center",
                    latitude=40.7128,
                    longitude=-74.0060,
                    service_radius_km=30.0,
                    accepted_categories=json.dumps(["ALL"]),
                    storage_facilities=json.dumps(["AMBIENT", "REFRIGERATED"]),
                    max_capacity_units=1500.0,
                )
                db.add(ngo_profile)
        tenant_id = tenant.id
    else:
        # Fallback to first active tenant if none specified
        fallback_tenant = db.execute(select(Tenant).where(Tenant.is_active == True)).scalars().first()
        if fallback_tenant:
            tenant_id = fallback_tenant.id

    new_user = User(
        id=f"user_{uuid.uuid4().hex[:12]}",
        tenant_id=tenant_id,
        email=clean_email,
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name.strip(),
        role=payload.role,
        is_active=True,
        last_login_at=datetime.now(timezone.utc),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    access_token = create_access_token(
        subject=new_user.id,
        tenant_id=new_user.tenant_id,
        role=new_user.role,
    )

    return SuccessEnvelope(
        data=LoginResponseData(
            access_token=access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserSummary(
                id=new_user.id,
                tenant_id=new_user.tenant_id,
                email=new_user.email,
                full_name=new_user.full_name,
                role=new_user.role,
                created_at=new_user.created_at,
            ),
        )
    )


@router.get("/me", response_model=SuccessEnvelope[AuthMeResponseData])
def get_current_user_profile(
    context: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db),
):
    """
    Retrieves authenticated user profile and associated tenant details.
    """
    user = db.execute(select(User).where(User.id == context.user_id)).scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    tenant_summary = None
    if context.tenant_id:
        tenant = db.execute(select(Tenant).where(Tenant.id == context.tenant_id)).scalar_one_or_none()
        if tenant:
            tenant_summary = TenantSummary(
                id=tenant.id,
                name=tenant.name,
                slug=tenant.slug,
                business_type=tenant.business_type,
                timezone=tenant.timezone,
                currency=tenant.currency,
            )

    return SuccessEnvelope(
        data=AuthMeResponseData(
            user=UserSummary(
                id=user.id,
                tenant_id=user.tenant_id,
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                created_at=user.created_at,
            ),
            tenant=tenant_summary,
        )
    )
