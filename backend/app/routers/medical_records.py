
import os
import shutil
from datetime import date
from pathlib import Path
from uuid import uuid4
from ..models import AIReportSummary

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    UploadFile,
    HTTPException,
)
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import MedicalRecord, User


router = APIRouter(
    prefix="/medical-records",
    tags=["Medical Records"],
)


UPLOAD_DIR = Path("uploads/medical_records").resolve()
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {
    ".pdf",
    ".jpg",
    ".jpeg",
    ".png",
}

MEDIA_TYPES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


# -----------------------------
# Request model
# -----------------------------

class MedicalRecordCreate(BaseModel):
    title: str
    record_type: str
    record_date: date | None = None


# -----------------------------
# Verify record ownership
# -----------------------------

def get_owned_record(
    record_id: int,
    db: Session,
    user_id: int,
):
    record = db.query(MedicalRecord).filter(
        MedicalRecord.id == record_id,
        MedicalRecord.user_id == user_id,
    ).first()

    if not record:
        raise HTTPException(
            status_code=404,
            detail="Medical record not found",
        )

    return record


# -----------------------------
# Safely resolve file path
# -----------------------------

def get_safe_file_path(file_name: str):

    file_path = (UPLOAD_DIR / file_name).resolve()

    if file_path.parent != UPLOAD_DIR:
        raise HTTPException(
            status_code=400,
            detail="Invalid file path",
        )

    return file_path


# -----------------------------
# Get attached file
# -----------------------------

def get_record_file(record: MedicalRecord):

    if not record.file_name:
        raise HTTPException(
            status_code=404,
            detail="No file attached to this record",
        )

    file_path = get_safe_file_path(record.file_name)

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="File not found on server",
        )

    return file_path


# -----------------------------
# Create a medical record
# -----------------------------

@router.post("/")
def create_medical_record(
    record: MedicalRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    new_record = MedicalRecord(
        title=record.title,
        record_type=record.record_type,
        record_date=record.record_date,
        status="Available",
        user_id=current_user.id,
    )

    db.add(new_record)
    db.commit()
    db.refresh(new_record)

    return new_record


# -----------------------------
# Get all medical records
# -----------------------------

@router.get("/")
def get_medical_records(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = db.query(MedicalRecord).filter(
        MedicalRecord.user_id == current_user.id
    ).all()

    return records


# -----------------------------
# Upload a medical record
# -----------------------------

@router.post("/upload")
def upload_medical_record(
    title: str = Form(...),
    record_type: str = Form(...),
    record_date: date | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    file_extension = os.path.splitext(
        file.filename or ""
    )[1].lower()

    if file_extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG and PNG files are allowed.",
        )

    # Generate a unique filename
    unique_filename = (
        f"{current_user.id}_{uuid4().hex}{file_extension}"
    )

    file_path = get_safe_file_path(unique_filename)

    try:
        with open(file_path, "xb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        new_record = MedicalRecord(
            title=title,
            record_type=record_type,
            record_date=record_date,
            status="Available",
            file_name=unique_filename,
            user_id=current_user.id,
        )

        db.add(new_record)
        db.commit()

    except Exception:
        db.rollback()

        if file_path.is_file():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail="Unable to save medical record",
        )

    db.refresh(new_record)

    return {
        "message": "Medical record uploaded successfully",
        "record": new_record,
        "filename": file.filename,
    }


# -----------------------------
# View a medical record
# -----------------------------

@router.get("/{record_id}/view")
def view_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    file_path = get_record_file(record)

    media_type = MEDIA_TYPES.get(
        file_path.suffix.lower(),
        "application/octet-stream",
    )

    return FileResponse(
        path=file_path,
        media_type=media_type,
        headers={
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


# -----------------------------
# Download a medical record
# -----------------------------

@router.get("/{record_id}/download")
def download_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    file_path = get_record_file(record)

    return FileResponse(
        path=file_path,
        filename=record.file_name,
        media_type="application/octet-stream",
        headers={
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


# -----------------------------
# Delete a medical record
# -----------------------------

@router.delete("/{record_id}")
def delete_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    file_name = record.file_name

    file_path = (
        get_safe_file_path(file_name)
        if file_name else None
    )
    db.query(AIReportSummary).filter(
    AIReportSummary.record_id == record.id,
    AIReportSummary.user_id == current_user.id
).delete(synchronize_session=False)
    db.delete(record)
    db.commit()

    # Preserve files referenced by other legacy records
    if file_path and file_path.is_file():

        remaining_reference = db.query(MedicalRecord).filter(
            MedicalRecord.file_name == file_name
        ).first()

        if not remaining_reference:
            try:
                file_path.unlink()
            except OSError:
                return {
                    "message": "Record deleted, but file cleanup failed",
                    "record_id": record_id,
                }

    return {
        "message": "Medical record deleted successfully",
        "record_id": record_id,
    }
