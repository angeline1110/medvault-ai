
import os
import shutil
from datetime import date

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
from ..models import MedicalRecord


router = APIRouter(
    prefix="/medical-records",
    tags=["Medical Records"],
)


UPLOAD_DIR = "uploads/medical_records"
os.makedirs(UPLOAD_DIR, exist_ok=True)


class MedicalRecordCreate(BaseModel):
    title: str
    record_type: str
    record_date: date | None = None


# Create a medical record without a file
@router.post("/")
def create_medical_record(
    record: MedicalRecordCreate,
    db: Session = Depends(get_db),
):
    new_record = MedicalRecord(
        title=record.title,
        record_type=record.record_type,
        record_date=record.record_date,
        status="Available",
        user_id=1,
    )

    db.add(new_record)
    db.commit()
    db.refresh(new_record)

    return new_record


# Get all medical records
@router.get("/")
def get_medical_records(
    db: Session = Depends(get_db),
):
    records = (
        db.query(MedicalRecord)
        .filter(MedicalRecord.user_id == 1)
        .all()
    )

    return records


# Upload a medical record
@router.post("/upload")
def upload_medical_record(
    title: str = Form(...),
    record_type: str = Form(...),
    record_date: date | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    allowed_extensions = {
        ".pdf",
        ".jpg",
        ".jpeg",
        ".png",
    }

    file_extension = os.path.splitext(
        file.filename or ""
    )[1].lower()

    if file_extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG and PNG files are allowed.",
        )

    file_path = os.path.join(
        UPLOAD_DIR,
        file.filename or "medical_record",
    )

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    new_record = MedicalRecord(
        title=title,
        record_type=record_type,
        record_date=record_date,
        status="Available",
        file_name=file.filename,
        user_id=1,
    )

    db.add(new_record)
    db.commit()
    db.refresh(new_record)

    return {
        "message": "Medical record uploaded successfully",
        "record": new_record,
        "filename": file.filename,
    }


# View a medical record
@router.get("/{record_id}/view")
def view_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
):
    record = (
        db.query(MedicalRecord)
        .filter(
            MedicalRecord.id == record_id,
            MedicalRecord.user_id == 1,
        )
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="Medical record not found",
        )

    if not record.file_name:
        raise HTTPException(
            status_code=404,
            detail="No file attached to this record",
        )

    file_path = os.path.join(
        UPLOAD_DIR,
        record.file_name,
    )

    if not os.path.exists(file_path):
        raise HTTPException(
            status_code=404,
            detail="File not found on server",
        )

    extension = os.path.splitext(
        record.file_name
    )[1].lower()

    media_types = {
        ".pdf": "application/pdf",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
    }

    media_type = media_types.get(
        extension,
        "application/octet-stream",
    )

    return FileResponse(
        path=file_path,
        media_type=media_type,
    )


# Download a medical record
@router.get("/{record_id}/download")
def download_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
):
    record = (
        db.query(MedicalRecord)
        .filter(
            MedicalRecord.id == record_id,
            MedicalRecord.user_id == 1,
        )
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="Medical record not found",
        )

    if not record.file_name:
        raise HTTPException(
            status_code=404,
            detail="No file attached to this record",
        )

    file_path = os.path.join(
        UPLOAD_DIR,
        record.file_name,
    )

    if not os.path.exists(file_path):
        raise HTTPException(
            status_code=404,
            detail="File not found on server",
        )

    return FileResponse(
        path=file_path,
        filename=record.file_name,
        media_type="application/octet-stream",
    )


# Delete a medical record
@router.delete("/{record_id}")
def delete_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
):
    record = (
        db.query(MedicalRecord)
        .filter(
            MedicalRecord.id == record_id,
            MedicalRecord.user_id == 1,
        )
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="Medical record not found",
        )

    # Delete the database record
    db.delete(record)
    db.commit()

    # Delete the uploaded file if it exists
    if record.file_name:
        file_path = os.path.join(
            UPLOAD_DIR,
            record.file_name,
        )

        if os.path.exists(file_path):
            os.remove(file_path)

    return {
        "message": "Medical record deleted successfully",
        "record_id": record_id,
    }
