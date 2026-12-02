
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import User
from ..services.pdf_service import extract_pdf_text

from .medical_records import (
    get_owned_record,
    get_record_file,
)


router = APIRouter(
    prefix="/ai-reports",
    tags=["AI Reports"],
)


@router.get("/{record_id}/extract")
def extract_report(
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

    try:
        result = extract_pdf_text(str(file_path))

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
