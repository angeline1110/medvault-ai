
from datetime import date, time, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import Appointment, User


router = APIRouter(
    prefix="/appointments",
    tags=["Appointments"],
)


# -----------------------------
# Request models
# -----------------------------

class AppointmentCreate(BaseModel):
    doctor_name: str
    specialization: str
    hospital_name: str
    appointment_date: date
    appointment_time: time
    reason: str | None = None
    notes: str | None = None


class AppointmentStatusUpdate(BaseModel):
    status: Literal[
        "Scheduled",
        "Completed",
        "Cancelled"
    ]


# -----------------------------
# Verify appointment ownership
# -----------------------------

def get_owned_appointment(
    appointment_id: int,
    db: Session,
    user_id: int,
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.user_id == user_id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=404,
            detail="Appointment not found",
        )

    return appointment


# -----------------------------
# Validate appointment date
# -----------------------------

def validate_appointment_date(
    appointment_date: date,
    appointment_time: time,
):
    appointment_datetime = datetime.combine(
        appointment_date,
        appointment_time,
    )

    if appointment_datetime < datetime.now():
        raise HTTPException(
            status_code=400,
            detail="Appointment cannot be scheduled in the past",
        )


# -----------------------------
# Schedule an appointment
# -----------------------------

@router.post("/")
def create_appointment(
    appointment: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    validate_appointment_date(
        appointment.appointment_date,
        appointment.appointment_time,
    )

    new_appointment = Appointment(
        **appointment.model_dump(),
        status="Scheduled",
        user_id=current_user.id,
    )

    db.add(new_appointment)
    db.commit()
    db.refresh(new_appointment)

    return new_appointment


# -----------------------------
# Get all appointments
# -----------------------------

@router.get("/")
def get_appointments(
    status: Literal[
        "Scheduled",
        "Completed",
        "Cancelled"
    ] | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Appointment).filter(
        Appointment.user_id == current_user.id
    )

    if status:
        query = query.filter(
            Appointment.status == status
        )

    return query.order_by(
        Appointment.appointment_date,
        Appointment.appointment_time,
    ).all()


# -----------------------------
# Get upcoming appointments
# -----------------------------

@router.get("/upcoming")
def get_upcoming_appointments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now()

    appointments = db.query(Appointment).filter(
        Appointment.user_id == current_user.id,
        Appointment.status == "Scheduled",
        Appointment.appointment_date >= now.date(),
    ).order_by(
        Appointment.appointment_date,
        Appointment.appointment_time,
    ).all()

    return [
        appointment
        for appointment in appointments
        if datetime.combine(
            appointment.appointment_date,
            appointment.appointment_time,
        ) >= now
    ]


# -----------------------------
# Get a specific appointment
# -----------------------------

@router.get("/{appointment_id}")
def get_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_owned_appointment(
        appointment_id,
        db,
        current_user.id,
    )


# -----------------------------
# Edit an appointment
# -----------------------------

@router.put("/{appointment_id}")
def update_appointment(
    appointment_id: int,
    updated_data: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    appointment = get_owned_appointment(
        appointment_id,
        db,
        current_user.id,
    )

    if appointment.status != "Scheduled":
        raise HTTPException(
            status_code=400,
            detail="Only scheduled appointments can be edited",
        )

    validate_appointment_date(
        updated_data.appointment_date,
        updated_data.appointment_time,
    )

    for field, value in updated_data.model_dump().items():
        setattr(appointment, field, value)

    db.commit()
    db.refresh(appointment)

    return appointment


# -----------------------------
# Update appointment status
# -----------------------------

@router.patch("/{appointment_id}/status")
def update_appointment_status(
    appointment_id: int,
    update: AppointmentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    appointment = get_owned_appointment(
        appointment_id,
        db,
        current_user.id,
    )

    if update.status == "Scheduled":
        validate_appointment_date(
            appointment.appointment_date,
            appointment.appointment_time,
        )

    appointment.status = update.status

    db.commit()
    db.refresh(appointment)

    return appointment


# -----------------------------
# Delete an appointment
# -----------------------------

@router.delete("/{appointment_id}")
def delete_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    appointment = get_owned_appointment(
        appointment_id,
        db,
        current_user.id,
    )

    db.delete(appointment)
    db.commit()

    return {
        "message": "Appointment deleted successfully",
        "appointment_id": appointment_id,
    }
