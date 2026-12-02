
from datetime import date, time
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
# Add a medicine
# -----------------------------

@router.post("/")
def add_medicine(
    medicine: MedicineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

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

    if len(set(medicine.times)) != len(medicine.times):
        raise HTTPException(
            status_code=400,
            detail="Duplicate medicine times are not allowed"
        )

    new_medicine = Medicine(
        name=medicine.name,
        dosage=medicine.dosage,
        frequency=medicine.frequency,
        time=medicine.times[0],
        start_date=medicine.start_date,
        end_date=medicine.end_date,
        status="Active",
        user_id=current_user.id
    )

    db.add(new_medicine)
    db.flush()

    for selected_time in medicine.times:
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
            for t in medicine.times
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

    return medicines


# -----------------------------
# Delete a medicine
# -----------------------------

@router.delete("/{medicine_id}")
def delete_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    medicine = db.query(Medicine).filter(
        Medicine.id == medicine_id,
        Medicine.user_id == current_user.id
    ).first()

    if not medicine:
        raise HTTPException(
            status_code=404,
            detail="Medicine not found"
        )

    # Delete dose history
    db.query(MedicineDose).filter(
        MedicineDose.medicine_id == medicine_id
    ).delete(synchronize_session=False)

    # Delete scheduled times
    db.query(MedicineScheduleTime).filter(
        MedicineScheduleTime.medicine_id == medicine_id
    ).delete(synchronize_session=False)

    # Delete medicine
    db.delete(medicine)
    db.commit()

    return {
        "message": "Medicine deleted successfully"
    }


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
        Medicine.user_id == current_user.id,
        Medicine.start_date <= dose_date,
        Medicine.end_date >= dose_date,
        Medicine.status == "Active"
    ).all()

    result = []

    for medicine in medicines:

        schedules = db.query(MedicineScheduleTime).filter(
            MedicineScheduleTime.medicine_id == medicine.id
        ).order_by(
            MedicineScheduleTime.dose_time
        ).all()

        for schedule in schedules:

            dose = db.query(MedicineDose).filter(
                MedicineDose.medicine_id == medicine.id,
                MedicineDose.dose_date == dose_date,
                MedicineDose.dose_time == schedule.dose_time
            ).first()

            result.append({
                "medicine_id": medicine.id,
                "medicine_name": medicine.name,
                "dosage": medicine.dosage,
                "dose_date": str(dose_date),
                "dose_time": schedule.dose_time.strftime(
                    "%H:%M:%S"
                ),
                "status": dose.status if dose else "Pending"
            })

    return result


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

    medicine = db.query(Medicine).filter(
        Medicine.id == medicine_id,
        Medicine.user_id == current_user.id
    ).first()

    if not medicine:
        raise HTTPException(
            status_code=404,
            detail="Medicine not found"
        )

    if dose_date < medicine.start_date or dose_date > medicine.end_date:
        raise HTTPException(
            status_code=400,
            detail="Dose date is outside the medicine's prescribed date range"
        )

    scheduled_time = db.query(MedicineScheduleTime).filter(
        MedicineScheduleTime.medicine_id == medicine_id,
        MedicineScheduleTime.dose_time == dose_time
    ).first()

    if not scheduled_time:
        raise HTTPException(
            status_code=400,
            detail="This time is not scheduled for the medicine"
        )

    dose = db.query(MedicineDose).filter(
        MedicineDose.medicine_id == medicine_id,
        MedicineDose.dose_date == dose_date,
        MedicineDose.dose_time == dose_time
    ).first()

    if dose:
        dose.status = status
    else:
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
