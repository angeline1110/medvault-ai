
from datetime import date
from pathlib import Path
from uuid import uuid4
from io import BytesIO

import pymupdf
from PIL import Image

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    UploadFile,
    HTTPException,
)

from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import (
    MedicalRecord,
    User,
    AIReportSummary,
    AIReportChatMessage,
)


router = APIRouter(
    prefix="/medical-records",
    tags=["Medical Records"],
)


# -----------------------------
# Upload configuration
# -----------------------------

UPLOAD_DIR = Path("uploads/medical_records").resolve()
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 10 * 1024 * 1024

MAX_IMAGE_PIXELS = 25_000_000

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
# Validate medical document
# -----------------------------

def validate_document(
    file_content: bytes,
    file_extension: str,
):

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size must not exceed 10 MB.",
        )

    # Validate PDF documents
    if file_extension == ".pdf":

        if not file_content.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is not a valid PDF.",
            )

        try:
            with pymupdf.open(
                stream=file_content,
                filetype="pdf",
            ) as document:

                if not document.is_pdf:
                    raise HTTPException(
                        status_code=400,
                        detail="Invalid PDF document.",
                    )

                if document.needs_pass:
                    raise HTTPException(
                        status_code=400,
                        detail="Password-protected PDFs are not supported.",
                    )

                if document.page_count == 0:
                    raise HTTPException(
                        status_code=400,
                        detail="The PDF contains no pages.",
                    )

        except HTTPException:
            raise

        except Exception:
            raise HTTPException(
                status_code=400,
                detail="The PDF is invalid or corrupted.",
            )

    # Validate image documents
    elif file_extension in {".jpg", ".jpeg", ".png"}:

        expected_format = (
            "PNG"
            if file_extension == ".png"
            else "JPEG"
        )

        try:
            with Image.open(BytesIO(file_content)) as image:

                if image.format != expected_format:
                    raise HTTPException(
                        status_code=400,
                        detail="File content does not match its extension.",
                    )

                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(
                        status_code=400,
                        detail="Image resolution is too large.",
                    )

                image.verify()

            # Reopen and decode to detect damaged images
            with Image.open(BytesIO(file_content)) as image:
                image.load()

        except HTTPException:
            raise

        except Exception:
            raise HTTPException(
                status_code=400,
                detail="The image is invalid or corrupted.",
            )

    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format.",
        )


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
    ).order_by(
        MedicalRecord.record_date.desc(),
        MedicalRecord.id.desc(),
    ).all()

    return records


# -----------------------------
# Upload a medical record
# -----------------------------

@router.post("/upload")
def upload_medical_record(
    title: str = Form(...),
    record_type: str = Form(...),
    record_date: date = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    title = title.strip()
    record_type = record_type.strip()

    if not title:
        raise HTTPException(
            status_code=400,
            detail="Medical record title is required.",
        )

    if not record_type:
        raise HTTPException(
            status_code=400,
            detail="Medical record type is required.",
        )

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="A medical document is required.",
        )

    file_extension = Path(
        file.filename
    ).suffix.lower()

    if file_extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG and PNG files are allowed.",
        )

    # Read at most 10 MB plus one byte
    try:
        file_content = file.file.read(
            MAX_FILE_SIZE + 1
        )

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read the uploaded file.",
        )

    finally:
        file.file.close()

    # Validate file before saving
    validate_document(
        file_content,
        file_extension,
    )

    # Generate a unique filename
    unique_filename = (
        f"{current_user.id}_{uuid4().hex}{file_extension}"
    )

    file_path = get_safe_file_path(unique_filename)

    file_created = False

    try:
        # Save validated document
        with open(file_path, "xb") as buffer:
            file_created = True
            buffer.write(file_content)

        # Save record in database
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

        if file_created:
            try:
                file_path.unlink(missing_ok=True)
            except OSError:
                pass

        raise HTTPException(
            status_code=500,
            detail="Unable to save medical record.",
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

    try:
        # Delete associated AI summary
        db.query(AIReportSummary).filter(
            AIReportSummary.record_id == record.id,
            AIReportSummary.user_id == current_user.id,
        ).delete(synchronize_session=False)

        db.query(AIReportChatMessage).filter(
            AIReportChatMessage.record_id == record.id,
            AIReportChatMessage.user_id == current_user.id,
        ).delete(synchronize_session=False)

        # Delete medical record
        db.delete(record)
        db.commit()

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to delete medical record.",
        )

    # Preserve files referenced by other legacy records
    if file_path and file_path.is_file():

        remaining_reference = db.query(
            MedicalRecord
        ).filter(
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
