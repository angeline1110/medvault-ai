
import os
import secrets
from io import BytesIO
from typing import Literal

import qrcode
from dotenv import load_dotenv

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import EmergencyProfile, User


router = APIRouter(
    prefix="/emergency",
    tags=["Emergency Access"],
)


load_dotenv()

PUBLIC_BASE_URL = os.getenv(
    "EMERGENCY_PUBLIC_BASE_URL",
    "http://localhost:5173",
).rstrip("/")


# -----------------------------
# Request models
# -----------------------------

class EmergencyProfileCreate(BaseModel):
    blood_group: Literal[
        "A+", "A-", "B+", "B-",
        "AB+", "AB-", "O+", "O-",
        "Unknown"
    ] | None = None

    allergies: str | None = None
    medical_conditions: str | None = None
    current_medications: str | None = None

    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    emergency_contact_relation: str | None = None

    additional_notes: str | None = None


class SharingUpdate(BaseModel):
    is_enabled: bool


# -----------------------------
# Helper functions
# -----------------------------

def generate_token():
    return secrets.token_urlsafe(32)


def get_profile(db: Session, user_id: int):
    profile = db.query(EmergencyProfile).filter(
        EmergencyProfile.user_id == user_id
    ).first()

    if not profile:
        raise HTTPException(
            status_code=404,
            detail="Emergency profile not found",
        )

    return profile


def get_public_url(profile):
    return (
        f"{PUBLIC_BASE_URL}/emergency/public/"
        f"{profile.access_token}"
    )


def serialize_profile(profile):
    return {
        "id": profile.id,
        "blood_group": profile.blood_group,
        "allergies": profile.allergies,
        "medical_conditions": profile.medical_conditions,
        "current_medications": profile.current_medications,
        "emergency_contact_name": profile.emergency_contact_name,
        "emergency_contact_phone": profile.emergency_contact_phone,
        "emergency_contact_relation": profile.emergency_contact_relation,
        "additional_notes": profile.additional_notes,
        "is_enabled": profile.is_enabled,
        "public_url": (
            get_public_url(profile)
            if profile.is_enabled else None
        ),
    }


# -----------------------------
# Create or update profile
# -----------------------------

@router.put("/profile")
def save_emergency_profile(
    data: EmergencyProfileCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = db.query(EmergencyProfile).filter(
        EmergencyProfile.user_id == current_user.id
    ).first()

    if profile:
        for field, value in data.model_dump().items():
            setattr(profile, field, value)

    else:
        profile = EmergencyProfile(
            **data.model_dump(),
            user_id=current_user.id,
            access_token=generate_token(),
            is_enabled=False,
        )

        db.add(profile)

    db.commit()
    db.refresh(profile)

    return serialize_profile(profile)


# -----------------------------
# Get own emergency profile
# -----------------------------

@router.get("/profile")
def get_emergency_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = get_profile(db, current_user.id)

    return serialize_profile(profile)


# -----------------------------
# Enable or disable sharing
# -----------------------------

@router.patch("/sharing")
def update_sharing(
    data: SharingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = get_profile(db, current_user.id)

    if profile.is_enabled and not data.is_enabled:
        # Revoke the previous QR link
        profile.access_token = generate_token()

    profile.is_enabled = data.is_enabled

    db.commit()
    db.refresh(profile)

    return {
        "message": (
            "Emergency sharing enabled"
            if profile.is_enabled
            else "Emergency sharing disabled"
        ),
        "is_enabled": profile.is_enabled,
        "public_url": (
            get_public_url(profile)
            if profile.is_enabled else None
        ),
    }


# -----------------------------
# Generate QR code
# -----------------------------

@router.get("/qr")
def generate_emergency_qr(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = get_profile(db, current_user.id)

    if not profile.is_enabled:
        raise HTTPException(
            status_code=403,
            detail="Emergency sharing is disabled",
        )

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )

    qr.add_data(get_public_url(profile))
    qr.make(fit=True)

    image = qr.make_image(
        fill_color="black",
        back_color="white",
    )

    buffer = BytesIO()
    image.save(buffer, format="PNG")
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="image/png",
        headers={
            "Cache-Control": "no-store",
        },
    )


# -----------------------------
# Regenerate emergency token
# -----------------------------

@router.post("/regenerate")
def regenerate_emergency_token(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = get_profile(db, current_user.id)

    profile.access_token = generate_token()

    db.commit()
    db.refresh(profile)

    return {
        "message": "Previous emergency link revoked",
        "public_url": (
            get_public_url(profile)
            if profile.is_enabled else None
        ),
    }


# -----------------------------
# Public emergency information
# No login required
# -----------------------------

@router.get("/public/{token}")
def get_public_emergency_profile(
    token: str,
    db: Session = Depends(get_db),
):
    profile = db.query(EmergencyProfile).filter(
        EmergencyProfile.access_token == token,
        EmergencyProfile.is_enabled == True,
    ).first()

    if not profile:
        raise HTTPException(
            status_code=404,
            detail="Emergency profile unavailable",
            headers={"Cache-Control": "no-store"},
        )

    user = db.query(User).filter(
        User.id == profile.user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="Emergency profile unavailable",
        )

    from fastapi.responses import JSONResponse

    return JSONResponse(
        content={
            "patient_name": user.full_name,
            "blood_group": profile.blood_group,
            "allergies": profile.allergies,
            "medical_conditions": profile.medical_conditions,
            "current_medications": profile.current_medications,
            "emergency_contact_name": profile.emergency_contact_name,
            "emergency_contact_phone": profile.emergency_contact_phone,
            "emergency_contact_relation": profile.emergency_contact_relation,
            "additional_notes": profile.additional_notes,
            "disclaimer": (
                "This information is self-reported "
                "and may not be medically verified."
            ),
        },
        headers={
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
            "Referrer-Policy": "no-referrer",
        },
    )


# -----------------------------
# Delete emergency profile
# -----------------------------

@router.delete("/profile")
def delete_emergency_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = get_profile(db, current_user.id)

    db.delete(profile)
    db.commit()

    return {
        "message": "Emergency profile deleted successfully"
    }
