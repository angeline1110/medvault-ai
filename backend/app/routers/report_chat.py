
import json

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
)

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user

from ..models import (
    User,
    AIReportSummary,
    AIReportChatMessage,
)

from ..services.report_chat_service import (
    generate_report_chat_response,
)

from .medical_records import (
    get_owned_record,
    get_record_file,
)


router = APIRouter(
    prefix="/ai-reports",
    tags=["AI Report Chat"],
)


MAX_HISTORY_MESSAGES = 20


class ChatRequest(BaseModel):

    question: str = Field(
        min_length=1,
        max_length=2000,
    )

    confirm_fictional_report: bool = False


def serialize_message(message):

    return {
        "id": message.id,
        "role": message.role,
        "message": message.message,
        "created_at": message.created_at,
    }


# Ask a question about a medical report

@router.post("/{record_id}/chat")
def chat_with_report(

    record_id: int,

    request: ChatRequest,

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

    if not request.confirm_fictional_report:

        raise HTTPException(
            status_code=400,
            detail=(
                "Confirm that the report and questions "
                "contain only fictional test data."
            ),
        )

    question = request.question.strip()

    if not question:

        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty",
        )

    file_path = get_record_file(record)

    # Retrieve recent conversation history

    previous_messages = db.query(
        AIReportChatMessage
    ).filter(

        AIReportChatMessage.record_id == record_id,

        AIReportChatMessage.user_id == current_user.id,

    ).order_by(

        AIReportChatMessage.id.desc()

    ).limit(

        MAX_HISTORY_MESSAGES

    ).all()

    previous_messages.reverse()

    history = [
        {
            "role": item.role,
            "message": item.message,
        }
        for item in previous_messages
    ]

    # Retrieve existing AI summary if available

    saved_summary = db.query(
        AIReportSummary
    ).filter(

        AIReportSummary.record_id == record_id,

        AIReportSummary.user_id == current_user.id,

    ).first()

    summary = None

    if saved_summary:

        try:

            summary = json.loads(
                saved_summary.summary_json
            )

        except (ValueError, TypeError):

            summary = None

    owner_id = current_user.id

    # End read transaction before external AI call

    db.rollback()

    # Generate conversational AI response

    try:

        result = generate_report_chat_response(

            file_path=str(file_path),

            question=question,

            history=history,

            summary=summary,
        )

    except FileNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="Medical document not found",
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception:

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to generate AI response. "
                "Please try again."
            ),
        )

    # Recheck ownership before saving

    record = get_owned_record(
        record_id,
        db,
        owner_id,
    )

    # Save question and answer together

    user_message = AIReportChatMessage(

        record_id=record_id,

        user_id=owner_id,

        role="user",

        message=question,
    )

    assistant_message = AIReportChatMessage(

        record_id=record_id,

        user_id=owner_id,

        role="assistant",

        message=result["answer"],
    )

    try:

        db.add(user_message)
        db.add(assistant_message)

        db.commit()

        db.refresh(user_message)
        db.refresh(assistant_message)

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to save conversation",
        )

    return {

        "record_id": record.id,

        "title": record.title,

        "user_message": serialize_message(
            user_message
        ),

        "assistant_message": serialize_message(
            assistant_message
        ),

        "model": result["model"],

        "disclaimer": result["disclaimer"],
    }


# Retrieve conversation history

@router.get("/{record_id}/chat")
def get_chat_history(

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

    messages = db.query(
        AIReportChatMessage
    ).filter(

        AIReportChatMessage.record_id == record_id,

        AIReportChatMessage.user_id == current_user.id,

    ).order_by(

        AIReportChatMessage.id.asc()

    ).all()

    return {

        "record_id": record.id,

        "title": record.title,

        "total_messages": len(messages),

        "messages": [
            serialize_message(message)
            for message in messages
        ],
    }


# Clear conversation history

@router.delete("/{record_id}/chat")
def clear_chat_history(

    record_id: int,

    response: Response,

    db: Session = Depends(get_db),

    current_user: User = Depends(
        get_current_user
    ),
):

    response.headers["Cache-Control"] = "no-store"

    get_owned_record(
        record_id,
        db,
        current_user.id,
    )

    try:

        deleted_count = db.query(
            AIReportChatMessage
        ).filter(

            AIReportChatMessage.record_id == record_id,

            AIReportChatMessage.user_id == current_user.id,

        ).delete(
            synchronize_session=False
        )

        db.commit()

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to clear conversation",
        )

    return {

        "message": "Chat history cleared successfully",

        "record_id": record_id,

        "deleted_messages": deleted_count,
    }
