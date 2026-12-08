

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    ForeignKey,
    Integer,
    String,
    Time,
    Text,
    UniqueConstraint,
)
from .database import Base
from datetime import datetime, timezone
from sqlalchemy import DateTime


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)


class MedicalRecord(Base):
    __tablename__ = "medical_records"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    record_type = Column(String, nullable=False)
    record_date = Column(Date, nullable=True)
    status = Column(String, default="Available")
    file_name = Column(String, nullable=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
    )


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    dosage = Column(String, nullable=False)
    frequency = Column(String, nullable=False)
    time = Column(Time, nullable=True)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    status = Column(String, default="Active")

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
    )


class MedicineScheduleTime(Base):
    __tablename__ = "medicine_schedule_times"

    id = Column(Integer, primary_key=True, index=True)

    medicine_id = Column(
        Integer,
        ForeignKey("medicines.id"),
        nullable=False,
    )

    dose_time = Column(Time, nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "medicine_id",
            "dose_time",
            name="unique_medicine_schedule_time",
        ),
    )
class MedicineDose(Base):
    __tablename__ = "medicine_doses"

    id = Column(Integer, primary_key=True, index=True)

    medicine_id = Column(
        Integer,
        ForeignKey("medicines.id"),
        nullable=False,
    )

    dose_date = Column(Date, nullable=False)
    dose_time = Column(Time, nullable=False)

    status = Column(
        String,
        default="Pending",
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint(
            "medicine_id",
            "dose_date",
            "dose_time",
        ),
    )

class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)

    doctor_name = Column(String, nullable=False)
    specialization = Column(String, nullable=False)
    hospital_name = Column(String, nullable=False)

    appointment_date = Column(Date, nullable=False)
    appointment_time = Column(Time, nullable=False)

    reason = Column(String, nullable=True)
    notes = Column(String, nullable=True)

    status = Column(
        String,
        default="Scheduled",
        nullable=False,
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

class EmergencyProfile(Base):
    __tablename__ = "emergency_profiles"

    id = Column(Integer, primary_key=True, index=True)

    blood_group = Column(String, nullable=True)
    allergies = Column(Text, nullable=True)
    medical_conditions = Column(Text, nullable=True)
    current_medications = Column(Text, nullable=True)

    emergency_contact_name = Column(String, nullable=True)
    emergency_contact_phone = Column(String, nullable=True)
    emergency_contact_relation = Column(String, nullable=True)

    additional_notes = Column(Text, nullable=True)

    access_token = Column(
        String,
        unique=True,
        index=True,
        nullable=False,
    )

    is_enabled = Column(
        Boolean,
        default=False,
        nullable=False,
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        unique=True,
        nullable=False,
    )


class AIReportSummary(Base):
    __tablename__ = "ai_report_summaries"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    record_id = Column(
        Integer,
        ForeignKey("medical_records.id"),
        nullable=False,
        unique=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    summary_json = Column(
        Text,
        nullable=False
    )

    model_name = Column(
        String,
        nullable=False
    )

    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False
    )

class AIReportChatMessage(Base):
    __tablename__ = "ai_report_chat_messages"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    record_id = Column(
        Integer,
        ForeignKey("medical_records.id"),
        nullable=False,
        index=True,
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    role = Column(
        String(20),
        nullable=False,
    )

    message = Column(
        Text,
        nullable=False,
    )

    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
