"""Course material routes — professor uploads, student/professor downloads."""

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError
from app.database import get_db
from app.dependencies import (
    get_current_professor,
    get_current_student,
    get_current_user,
    get_auth_context,
)
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User
from app.schemas.course_material import CourseMaterialRead
from app.services import course_material_service

router = APIRouter(tags=["Course Materials"])


# ── Professor: upload / list mine / delete ──────────────────────────────────

@router.post(
    "/api/professors/me/courses/{course_id}/materials",
    response_model=CourseMaterialRead,
)
async def upload_material_endpoint(
    course_id: int,
    file: UploadFile = File(...),
    title: str = Form(...),
    description: str | None = Form(None),
    professor: Professor = Depends(get_current_professor),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a PDF for one of the professor's courses."""
    return await course_material_service.upload_material(
        db, professor.id, user.id, course_id, file, title, description
    )


@router.get(
    "/api/professors/me/materials",
    response_model=list[CourseMaterialRead],
)
async def list_my_materials_professor(
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """All materials across courses this professor teaches."""
    return await course_material_service.list_professor_materials(db, professor.id)


@router.delete("/api/professors/me/materials/{material_id}")
async def delete_material_endpoint(
    material_id: int,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Delete a material the professor owns."""
    await course_material_service.delete_material(db, professor.id, material_id)
    return {"success": True}


# ── Student: list mine ──────────────────────────────────────────────────────

@router.get(
    "/api/students/me/materials",
    response_model=list[CourseMaterialRead],
)
async def list_my_materials_student(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """All materials across courses this student is enrolled in."""
    return await course_material_service.list_student_materials(db, student.id)


# ── Shared download — works for both roles, per-role access check ──────────

@router.get("/api/materials/{material_id}/download")
async def download_material_endpoint(
    material_id: int,
    user: User = Depends(get_current_user),
    ctx=Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    """Stream the PDF bytes if the caller has access (professor teaches the
    course OR student is enrolled in it)."""
    material = await course_material_service.get_material_with_data(db, material_id)

    allowed = False
    if (
        ctx.active_role == "professor"
        and user.faculty_member
        and user.faculty_member.professor_profile
    ):
        allowed = await course_material_service.professor_teaches_course(
            db, user.faculty_member.professor_profile.id, material.course_id
        )
    elif ctx.active_role == "student" and user.student_profile:
        allowed = await course_material_service.student_can_access_course(
            db, user.student_profile.id, material.course_id
        )

    if not allowed:
        raise ForbiddenError("You don't have access to this material.")

    safe_name = material.filename.replace('"', '')
    return Response(
        content=material.data,
        media_type=material.content_type or "application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{safe_name}"',
            "Content-Length": str(material.size_bytes),
        },
    )
