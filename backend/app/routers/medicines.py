
from datetime import date, time, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import (
    User,
    Medicine,
    MedicineDose,
    MedicineScheduleTime
)


router = APIRouter(
    prefix="/medicines",
    tags=["Medicines"]
)


# -----------------------------
# Request models
# -----------------------------

class MedicineCreate(BaseModel):
    name: str
    dosage: str
    frequency: str
    times: list[time]
    start_date: date
    end_date: date


# -----------------------------
# Helper functions
# -----------------------------

def validate_medicine(medicine):

    if not all([
        medicine.name.strip(),
        medicine.dosage.strip(),
        medicine.frequency.strip()
    ]):
        raise HTTPException(
            status_code=400,
            detail="Medicine name, dosage and frequency are required"
        )

    if not medicine.times:
        raise HTTPException(
            status_code=400,
            detail="At least one medicine time is required"
        )

    if medicine.end_date < medicine.start_date:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be before start date"
        )

    if any(t.tzinfo is not None for t in medicine.times):
        raise HTTPException(
            status_code=400,
            detail="Use local medicine times without timezone offsets"
        )

    if len(set(medicine.times)) != len(medicine.times):
        raise HTTPException(
            status_code=400,
            detail="Duplicate medicine times are not allowed"
        )


def get_owned_medicine(medicine_id, db, user_id):

    medicine = db.query(Medicine).filter(
        Medicine.id == medicine_id,
        Medicine.user_id == user_id
    ).first()

    if not medicine:
        raise HTTPException(
            status_code=404,
            detail="Medicine not found"
        )

    return medicine


def serialize_medicine(medicine, db):

    schedules = db.query(MedicineScheduleTime).filter(
        MedicineScheduleTime.medicine_id == medicine.id
    ).order_by(
        MedicineScheduleTime.dose_time
    ).all()

    return {
        "id": medicine.id,
        "name": medicine.name,
        "dosage": medicine.dosage,
        "frequency": medicine.frequency,
        "time": medicine.time,
        "times": [
            schedule.dose_time.strftime("%H:%M:%S")
            for schedule in schedules
        ],
        "start_date": medicine.start_date,
        "end_date": medicine.end_date,
        "status": medicine.status,
        "user_id": medicine.user_id
    }


# -----------------------------
# Add a medicine
# -----------------------------

@router.post("/")
def add_medicine(
    medicine: MedicineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    validate_medicine(medicine)

    selected_times = sorted(medicine.times)

    new_medicine = Medicine(
        name=medicine.name.strip(),
        dosage=medicine.dosage.strip(),
        frequency=medicine.frequency.strip(),
        time=selected_times[0],
        start_date=medicine.start_date,
        end_date=medicine.end_date,
        status="Active",
        user_id=current_user.id
    )

    db.add(new_medicine)
    db.flush()

    for selected_time in selected_times:

        schedule = MedicineScheduleTime(
            medicine_id=new_medicine.id,
            dose_time=selected_time
        )

        db.add(schedule)

    db.commit()
    db.refresh(new_medicine)

    return {
        "message": "Medicine added successfully",
        "medicine_id": new_medicine.id,
        "times": [
            t.strftime("%H:%M:%S")
            for t in selected_times
        ]
    }


# -----------------------------
# Get all medicines
# -----------------------------

@router.get("/")
def get_medicines(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicines = db.query(Medicine).filter(
        Medicine.user_id == current_user.id
    ).all()

    return [
        serialize_medicine(medicine, db)
        for medicine in medicines
    ]


# -----------------------------
# Get dose statuses for a date
# -----------------------------

@router.get("/doses/")
def get_doses(
    dose_date: date = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicines = db.query(Medicine).filter(
        Medicine.user_id == current_user.id
    ).all()

    result = []

    for medicine in medicines:

        recorded_doses = db.query(MedicineDose).filter(
            MedicineDose.medicine_id == medicine.id,
            MedicineDose.dose_date == dose_date
        ).all()

        recorded_map = {
            dose.dose_time: dose.status
            for dose in recorded_doses
        }

        dose_times = set(recorded_map.keys())

        if (
            medicine.start_date <= dose_date
            <= medicine.end_date
            and medicine.status == "Active"
        ):

            schedules = db.query(MedicineScheduleTime).filter(
                MedicineScheduleTime.medicine_id == medicine.id
            ).all()

            dose_times.update(
                schedule.dose_time
                for schedule in schedules
            )

        for selected_time in sorted(dose_times):

            result.append({
                "medicine_id": medicine.id,
                "medicine_name": medicine.name,
                "dosage": medicine.dosage,
                "dose_date": str(dose_date),
                "dose_time": selected_time.strftime(
                    "%H:%M:%S"
                ),
                "status": recorded_map.get(
                    selected_time,
                    "Pending"
                )
            })

    return sorted(
        result,
        key=lambda item: item["dose_time"]
    )


# -----------------------------
# Today's medicine reminders
# -----------------------------

@router.get("/reminders/today")
def get_today_reminders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    now = datetime.now()
    today = now.date()

    doses = get_doses(
        dose_date=today,
        db=db,
        current_user=current_user
    )

    reminders = []

    for dose in doses:

        scheduled_time = datetime.combine(
            today,
            time.fromisoformat(dose["dose_time"])
        )

        reminder_status = dose["status"]

        if dose["status"] == "Pending":

            if now < scheduled_time:
                reminder_status = "Upcoming"

            elif now <= scheduled_time + timedelta(minutes=30):
                reminder_status = "Due"

            else:
                reminder_status = "Overdue"

        reminders.append({
            **dose,
            "reminder_status": reminder_status
        })

    return {
        "date": str(today),
        "current_time": now.strftime("%H:%M:%S"),
        "total_reminders": len(reminders),
        "reminders": reminders
    }


# -----------------------------
# Today's medication progress
# -----------------------------

@router.get("/progress/today")
def get_today_progress(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    reminder_data = get_today_reminders(
        db=db,
        current_user=current_user
    )

    reminders = reminder_data["reminders"]

    total = len(reminders)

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
        round((taken / total) * 100, 2)
        if total > 0 else 0
    )

    return {
        "date": reminder_data["date"],
        "total_doses": total,
        "taken": taken,
        "missed": missed,
        "pending": pending,
        "upcoming": upcoming,
        "due": due,
        "overdue": overdue,
        "completion_percentage": completion_percentage
    }



# -----------------------------
# Get individual medicine
# -----------------------------

@router.get("/{medicine_id}")
def get_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicine = get_owned_medicine(
        medicine_id,
        db,
        current_user.id
    )

    return serialize_medicine(medicine, db)


# -----------------------------
# Edit medicine
# -----------------------------

@router.put("/{medicine_id}")
def edit_medicine(
    medicine_id: int,
    updated: MedicineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicine = get_owned_medicine(
        medicine_id,
        db,
        current_user.id
    )

    validate_medicine(updated)

    existing_schedules = db.query(
        MedicineScheduleTime
    ).filter(
        MedicineScheduleTime.medicine_id == medicine_id
    ).all()

    old_times = {
        schedule.dose_time
        for schedule in existing_schedules
    }

    new_times = set(updated.times)

    schedule_changed = (
        old_times != new_times
        or medicine.start_date != updated.start_date
        or medicine.end_date != updated.end_date
    )

    if schedule_changed:

        recorded_dose = db.query(MedicineDose).filter(
            MedicineDose.medicine_id == medicine_id,
            MedicineDose.dose_date >= date.today()
        ).first()

        if recorded_dose:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Schedule cannot be changed while "
                    "today's or future doses are recorded"
                )
            )

    medicine.name = updated.name.strip()
    medicine.dosage = updated.dosage.strip()
    medicine.frequency = updated.frequency.strip()
    medicine.start_date = updated.start_date
    medicine.end_date = updated.end_date
    medicine.time = min(new_times)

    # Remove timings that are no longer required
    for schedule in existing_schedules:

        if schedule.dose_time not in new_times:
            db.delete(schedule)

    # Add newly selected timings
    for selected_time in new_times - old_times:

        db.add(
            MedicineScheduleTime(
                medicine_id=medicine_id,
                dose_time=selected_time
            )
        )

    # Existing dose records are not deleted
    db.commit()
    db.refresh(medicine)

    return {
        "message": "Medicine updated successfully",
        "medicine": serialize_medicine(medicine, db)
    }


# -----------------------------
# Delete a medicine
# -----------------------------

@router.delete("/{medicine_id}")
def delete_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicine = get_owned_medicine(
        medicine_id,
        db,
        current_user.id
    )

    db.query(MedicineDose).filter(
        MedicineDose.medicine_id == medicine_id
    ).delete(synchronize_session=False)

    db.query(MedicineScheduleTime).filter(
        MedicineScheduleTime.medicine_id == medicine_id
    ).delete(synchronize_session=False)

    db.delete(medicine)
    db.commit()

    return {
        "message": "Medicine deleted successfully"
    }


# -----------------------------
# Update dose status
# -----------------------------

@router.put("/{medicine_id}/doses/{dose_date}/{dose_time}")
def update_dose_status(
    medicine_id: int,
    dose_date: date,
    dose_time: time,
    status: Literal["Pending", "Taken", "Missed"],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicine = get_owned_medicine(
        medicine_id,
        db,
        current_user.id
    )

    dose = db.query(MedicineDose).filter(
        MedicineDose.medicine_id == medicine_id,
        MedicineDose.dose_date == dose_date,
        MedicineDose.dose_time == dose_time
    ).first()

    # Allow corrections to existing historical records
    if dose:
        dose.status = status

    else:

        if (
            dose_date < medicine.start_date
            or dose_date > medicine.end_date
        ):
            raise HTTPException(
                status_code=400,
                detail="Dose date is outside the prescribed date range"
            )

        scheduled_time = db.query(
            MedicineScheduleTime
        ).filter(
            MedicineScheduleTime.medicine_id == medicine_id,
            MedicineScheduleTime.dose_time == dose_time
        ).first()

        if not scheduled_time:
            raise HTTPException(
                status_code=400,
                detail="This time is not scheduled for the medicine"
            )

        dose = MedicineDose(
            medicine_id=medicine_id,
            dose_date=dose_date,
            dose_time=dose_time,
            status=status
        )

        db.add(dose)

    db.commit()
    db.refresh(dose)

    return {
        "message": "Dose status updated successfully",
        "medicine_id": medicine_id,
        "dose_date": str(dose_date),
        "dose_time": dose_time.strftime("%H:%M:%S"),
        "status": dose.status
    }
