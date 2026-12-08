from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine
import app.models

from app.routers.users import router as user_router
from app.routers.medicines import router as medicine_router
from app.routers.medical_records import router as medical_records_router
from app.routers.appointments import router as appointment_router
from app.routers.emergency import router as emergency_router
from app.routers.ai_reports import router as ai_reports_router
from .routers.dashboard import router as dashboard_router
from .routers.report_chat import router as report_chat_router


app = FastAPI(title="MedVault AI API")


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Create database tables
Base.metadata.create_all(bind=engine)


# Include routers
app.include_router(user_router)
app.include_router(medicine_router)
app.include_router(medical_records_router)
app.include_router(appointment_router)
app.include_router(emergency_router)
app.include_router(ai_reports_router)
app.include_router(dashboard_router)
app.include_router(report_chat_router)


@app.get("/")
def root():
    return {
        "message": "Welcome to MedVault AI API"
    }