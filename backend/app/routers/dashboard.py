
from datetime import datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user

from ..models import (
    User,
    MedicalRecord,
    Medicine,
    Appointment,
    EmergencyProfile,
    AIReportSummary
)

from .medicines import get_today_reminders


router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)


@router.get("/")
def get_dashboard(
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    response.headers["Cache-Control"] = "no-store"

    user_id = current_user.id

    now = datetime.now()
    today = now.date()

    # -----------------------------
    # Medical records
    # -----------------------------

    records_query = db.query(MedicalRecord).filter(
        MedicalRecord.user_id == user_id
    )

    total_records = records_query.count()

    recent_records = records_query.order_by(
        MedicalRecord.record_date.desc(),
        MedicalRecord.id.desc()
    ).limit(5).all()

    # -----------------------------
    # Active medicines
    # -----------------------------

    active_medicines = db.query(Medicine).filter(
        Medicine.user_id == user_id,
        Medicine.status == "Active",
        Medicine.start_date <= today,
        Medicine.end_date >= today
    ).count()

    # -----------------------------
    # Today's medicine reminders
    # -----------------------------

    reminder_data = get_today_reminders(
        db=db,
        current_user=current_user
    )

    reminders = reminder_data["reminders"]

    total_doses = len(reminders)

    taken = sum(
        r["reminder_status"] == "Taken"
        for r in reminders
    )

    missed = sum(
        r["reminder_status"] == "Missed"
        for r in reminders
    )

    upcoming = sum(
        r["reminder_status"] == "Upcoming"
        for r in reminders
    )

    due = sum(
        r["reminder_status"] == "Due"
        for r in reminders
    )

    overdue = sum(
        r["reminder_status"] == "Overdue"
        for r in reminders
    )

    pending = upcoming + due + overdue

    completion_percentage = (
        round((taken / total_doses) * 100, 2)
        if total_doses > 0 else 0
    )

    # -----------------------------
    # Upcoming appointments
    # -----------------------------

    appointments_query = db.query(Appointment).filter(
        Appointment.user_id == user_id,
        Appointment.status == "Scheduled",
        or_(
            Appointment.appointment_date > today,
            and_(
                Appointment.appointment_date == today,
                Appointment.appointment_time >= now.time()
            )
        )
    )

    total_upcoming_appointments = (
        appointments_query.count()
    )

    upcoming_appointments = appointments_query.order_by(
        Appointment.appointment_date,
        Appointment.appointment_time
    ).limit(5).all()

    # -----------------------------
    # Saved AI report summaries
    # -----------------------------

    total_ai_summaries = db.query(
        AIReportSummary
    ).join(
        MedicalRecord,
        AIReportSummary.record_id == MedicalRecord.id
    ).filter(
        AIReportSummary.user_id == user_id,
        MedicalRecord.user_id == user_id
    ).count()

    # -----------------------------
    # Emergency profile
    # -----------------------------

    emergency_profile = db.query(
        EmergencyProfile
    ).filter(
        EmergencyProfile.user_id == user_id
    ).first()

    # -----------------------------
    # Dashboard response
    # -----------------------------

    return {

        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "email": current_user.email
        },

        "date": str(today),

        "overview": {
            "total_medical_records": total_records,
            "active_medicines": active_medicines,
            "upcoming_appointments":
                total_upcoming_appointments,
            "ai_report_summaries": total_ai_summaries
        },

        "medication_progress": {
            "total_doses": total_doses,
            "taken": taken,
            "missed": missed,
            "pending": pending,
            "upcoming": upcoming,
            "due": due,
            "overdue": overdue,
            "completion_percentage":
                completion_percentage
        },

        "medicine_reminders": reminders,

        "recent_medical_records": [
            {
                "id": record.id,
                "title": record.title,
                "record_type": record.record_type,
                "record_date": record.record_date,
                "status": record.status,
                "has_file": bool(record.file_name)
            }
            for record in recent_records
        ],

        "upcoming_appointments": [
            {
                "id": appointment.id,
                "doctor_name": appointment.doctor_name,
                "specialization":
                    appointment.specialization,
                "hospital_name":
                    appointment.hospital_name,
                "appointment_date":
                    appointment.appointment_date,
                "appointment_time":
                    appointment.appointment_time,
                "status": appointment.status
            }
            for appointment in upcoming_appointments
        ],

        "next_appointment": (
            {
                "id": upcoming_appointments[0].id,
                "doctor_name":
                    upcoming_appointments[0].doctor_name,
                "hospital_name":
                    upcoming_appointments[0].hospital_name,
                "appointment_date":
                    upcoming_appointments[0].appointment_date,
                "appointment_time":
                    upcoming_appointments[0].appointment_time
            }
            if upcoming_appointments else None
        ),

        "emergency_profile": {
            "profile_created": emergency_profile is not None,
            "sharing_enabled": (
                emergency_profile.is_enabled
                if emergency_profile else False
            )
        }
    }
