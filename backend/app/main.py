import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.core.redis import close_redis, init_redis
from app.routers import dean_chat

logger = logging.getLogger(__name__)
from app.routers import (
    admin,
    announcements,
    auth,
    campus_locations,
    chat,
    competency,
    courses,
    curriculum,
    department_heads,
    departments,
    deans,
    exams,
    faqs,
    financial,
    hcf,
    professors,
    rag,
    schedules,
    students,
    voice,
    admin_chat,
    attendance,
    professor_chat,
    course_materials,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_redis()
    yield
    await close_redis()


app = FastAPI(
    title="Smart University Assistant",
    description="AI Campus Companion - Backend API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



@app.get("/", tags=["App"])
async def root():
    return {"message": "Smart University Assistant API", "version": "1.0.0"}


@app.get("/health", tags=["App"])
async def health():
    return {"status": "healthy"}


# Register routers (alphabetical order)
app.include_router(admin.router)
app.include_router(announcements.router)
app.include_router(auth.router)
app.include_router(campus_locations.router)
app.include_router(chat.router)
app.include_router(competency.router)
app.include_router(courses.router)
app.include_router(curriculum.router)
app.include_router(department_heads.router)
app.include_router(departments.router)
app.include_router(deans.router)
app.include_router(exams.router)
app.include_router(faqs.router)
app.include_router(financial.router)
app.include_router(hcf.router)
app.include_router(professors.router)
app.include_router(rag.router)
app.include_router(schedules.router)
app.include_router(students.router)
app.include_router(voice.router)
app.include_router(admin_chat.router)
app.include_router(attendance.router)
app.include_router(professor_chat.router)
app.include_router(course_materials.router)
app.include_router(hod_chat.router)
app.include_router(dean_chat.router)
@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError):
    detail = str(exc.orig) if exc.orig else str(exc)
    if "unique" in detail.lower() or "duplicate" in detail.lower():
        # Extract useful info from the detail message
        msg = "A record with that value already exists."
        if "ix_users_email" in detail or "email" in detail.lower():
            msg = "Email already registered."
        elif "ix_users_rfid_tag" in detail or "rfid_tag" in detail.lower():
            msg = "RFID tag already in use."
        elif "student_number" in detail.lower():
            msg = "Student number already exists."
        return JSONResponse(status_code=409, content={"detail": msg})
    if "foreign" in detail.lower():
        msg = "Referenced record does not exist."
        if "department" in detail.lower():
            msg = "Department does not exist."
        elif "course" in detail.lower():
            msg = "Course does not exist."
        elif "student" in detail.lower():
            msg = "Student does not exist."
        return JSONResponse(status_code=400, content={"detail": msg})
    logger.error("Unhandled IntegrityError: %s", detail)
    return JSONResponse(status_code=400, content={"detail": "Database constraint violation."})


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception on %s %s: %s", request.method, request.url.path, exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again later."},
    )
