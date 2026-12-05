
import json

from sqlalchemy.exc import IntegrityError

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
)

from sqlalchemy.orm import Session
from pydantic import BaseModel

from ..database import get_db
from ..auth import get_current_user

from ..models import (
    User,
    AIReportSummary,
)

from ..services.pdf_service import extract_pdf_text

from ..services.gemini_service import (
    generate_medical_summary,
)

from .medical_records import (
    get_owned_record,
    get_record_file,
)


router = APIRouter(
    prefix="/ai-reports",
    tags=["AI Reports"],
)


class SummaryRequest(BaseModel):

    confirm_fictional_report: bool = False


# Extract text from regular PDFs

@router.get("/{record_id}/extract")
def extract_report(

    record_id: int,

    response: Response,

    db: Session = Depends(get_db),

    current_user: User = Depends(
        get_current_user
    ),
):

    response.headers["Cache-Control"] = "no-store"

    record = get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    file_path = get_record_file(record)

    try:

        result = extract_pdf_text(
            str(file_path)
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except FileNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="Report file not found",
        )

    except Exception:

        raise HTTPException(
            status_code=500,
            detail="Unable to extract PDF text",
        )

    return {
        "record_id": record.id,
        "title": record.title,
        **result,
    }


# Generate AI summary for PDFs and images

@router.post("/{record_id}/summarize")
def summarize_report(

    record_id: int,

    request: SummaryRequest,

    response: Response,

    regenerate: bool = False,

    db: Session = Depends(get_db),

    current_user: User = Depends(
        get_current_user
    ),
):

    response.headers["Cache-Control"] = "no-store"

    record = get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    existing_summary = db.query(
        AIReportSummary
    ).filter(

        AIReportSummary.record_id == record_id,

        AIReportSummary.user_id == current_user.id,

    ).first()

    # Return saved summary without Gemini API call

    if existing_summary and not regenerate:

        return {
            "record_id": record.id,
            "title": record.title,
            "source": "database",
            "created_at": existing_summary.created_at,
            "updated_at": existing_summary.updated_at,
            "summary": json.loads(
                existing_summary.summary_json
            ),
        }

    # Require confirmation before external AI processing

    if not request.confirm_fictional_report:

        raise HTTPException(
            status_code=400,
            detail=(
                "Only fictional reports are "
                "supported during testing"
            ),
        )

    file_path = get_record_file(record)

    allowed_extensions = {
        ".pdf",
        ".jpg",
        ".jpeg",
        ".png",
    }

    if (
        file_path.suffix.lower()
        not in allowed_extensions
    ):

        raise HTTPException(
            status_code=400,
            detail="Unsupported medical document format",
        )

    try:

        summary = generate_medical_summary(
            file_path=str(file_path)
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except FileNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="Report file not found",
        )

    except Exception:

        raise HTTPException(
            status_code=502,
            detail="AI summarization failed",
        )

    # Update existing summary

    if existing_summary:

        saved_summary = existing_summary

        saved_summary.summary_json = json.dumps(
            summary,
            ensure_ascii=False,
        )

        saved_summary.model_name = summary["model"]

    # Create new summary

    else:

        saved_summary = AIReportSummary(

            record_id=record.id,

            user_id=current_user.id,

            summary_json=json.dumps(
                summary,
                ensure_ascii=False,
            ),

            model_name=summary["model"],
        )

        db.add(saved_summary)

    try:

        db.commit()

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail=(
                "Summary already exists. "
                "Please retrieve it again."
            ),
        )

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to save AI summary",
        )

    db.refresh(saved_summary)

    return {
        "record_id": record.id,
        "title": record.title,
        "source": "gemini",
        "created_at": saved_summary.created_at,
        "updated_at": saved_summary.updated_at,
        "summary": summary,
    }


# Retrieve saved AI summary

@router.get("/{record_id}/summary")
def get_saved_summary(

    record_id: int,

    response: Response,

    db: Session = Depends(get_db),

    current_user: User = Depends(
        get_current_user
    ),
):

    response.headers["Cache-Control"] = "no-store"

    record = get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    saved_summary = db.query(
        AIReportSummary
    ).filter(

        AIReportSummary.record_id == record_id,

        AIReportSummary.user_id == current_user.id,

    ).first()

    if not saved_summary:

        raise HTTPException(
            status_code=404,
            detail="AI summary not found",
        )

    return {
        "record_id": record.id,
        "title": record.title,
        "source": "database",
        "created_at": saved_summary.created_at,
        "updated_at": saved_summary.updated_at,
        "summary": json.loads(
            saved_summary.summary_json
        ),
    }
