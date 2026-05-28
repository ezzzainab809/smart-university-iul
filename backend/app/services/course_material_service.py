"""Course materials (PDF) service — upload, list, download, delete."""

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from fastapi import UploadFile

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.models.course import Course
from app.models.course_material import CourseMaterial
from app.models.course_section import CourseSection
from app.models.enrollment import StudentEnrollment
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.user import User


# Eager-load options reused by every list query — both `course` (for code/name)
# and `uploaded_by.faculty_member` (for uploader_name) are read by _to_dict, so
# they must be loaded inside the awaited query (lazy = MissingGreenlet in async).
def _list_options():
    return (
        selectinload(CourseMaterial.course),
        selectinload(CourseMaterial.uploaded_by).selectinload(User.faculty_member),
    )

MAX_UPLOAD_SIZE = 20 * 1024 * 1024  # 20 MB


# ── Access helpers ───────────────────────────────────────────────────────────

async def professor_teaches_course(
    db: AsyncSession, professor_id: int, course_id: int
) -> bool:
    """True if the professor is the course's catalog instructor OR teaches
    any section of it."""
    course = (await db.execute(
        select(Course).where(Course.id == course_id)
    )).unique().scalars().first()
    if not course:
        return False
    if course.instructor_id == professor_id:
        return True
    sec = (await db.execute(
        select(CourseSection.id)
        .where(CourseSection.course_id == course_id)
        .where(CourseSection.instructor_id == professor_id)
        .limit(1)
    )).first()
    return sec is not None


async def student_can_access_course(
    db: AsyncSession, student_id: int, course_id: int
) -> bool:
    """True if the student has any enrollment in any section of this course."""
    rec = (await db.execute(
        select(StudentEnrollment.id)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(StudentEnrollment.student_id == student_id)
        .where(CourseSection.course_id == course_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
        .limit(1)
    )).first()
    return rec is not None


# ── Serializer ───────────────────────────────────────────────────────────────

def _to_dict(m: CourseMaterial) -> dict:
    course = m.course
    uploader = m.uploaded_by
    uploader_name = None
    if uploader and uploader.faculty_member:
        fm: FacultyMember = uploader.faculty_member
        uploader_name = f"{fm.first_name} {fm.last_name}".strip()
    return {
        "id": m.id,
        "course_id": m.course_id,
        "course_code": course.code if course else None,
        "course_name": course.name if course else None,
        "title": m.title,
        "description": m.description,
        "filename": m.filename,
        "content_type": m.content_type,
        "size_bytes": m.size_bytes,
        "uploaded_at": m.uploaded_at,
        "uploader_name": uploader_name,
    }


# ── Queries ──────────────────────────────────────────────────────────────────

async def list_materials_for_course(
    db: AsyncSession, course_id: int
) -> list[dict]:
    rows = (await db.execute(
        select(CourseMaterial)
        .options(*_list_options())
        .where(CourseMaterial.course_id == course_id)
        .order_by(CourseMaterial.uploaded_at.desc())
    )).unique().scalars().all()
    return [_to_dict(m) for m in rows]


async def list_professor_materials(
    db: AsyncSession, professor_id: int
) -> list[dict]:
    """All materials across courses this professor teaches."""
    course_ids = [r[0] for r in (await db.execute(
        select(Course.id).where(
            or_(
                Course.instructor_id == professor_id,
                Course.id.in_(
                    select(CourseSection.course_id).where(
                        CourseSection.instructor_id == professor_id
                    )
                ),
            )
        )
    )).all()]
    if not course_ids:
        return []
    rows = (await db.execute(
        select(CourseMaterial)
        .options(*_list_options())
        .where(CourseMaterial.course_id.in_(course_ids))
        .order_by(CourseMaterial.uploaded_at.desc())
    )).unique().scalars().all()
    return [_to_dict(m) for m in rows]


async def list_student_materials(
    db: AsyncSession, student_id: int
) -> list[dict]:
    """All materials across courses this student is enrolled in."""
    course_ids = [r[0] for r in (await db.execute(
        select(CourseSection.course_id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
        .distinct()
    )).all()]
    if not course_ids:
        return []
    rows = (await db.execute(
        select(CourseMaterial)
        .options(*_list_options())
        .where(CourseMaterial.course_id.in_(course_ids))
        .order_by(CourseMaterial.uploaded_at.desc())
    )).unique().scalars().all()
    return [_to_dict(m) for m in rows]


# ── Writes ───────────────────────────────────────────────────────────────────

async def upload_material(
    db: AsyncSession,
    professor_id: int,
    user_id: int,
    course_id: int,
    file: UploadFile,
    title: str,
    description: str | None,
) -> dict:
    if not await professor_teaches_course(db, professor_id, course_id):
        raise ForbiddenError("You don't teach this course.")
    if not title or not title.strip():
        raise BadRequestError("Title is required.")
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise BadRequestError("Only PDF files are allowed.")

    data = await file.read()
    if not data:
        raise BadRequestError("File is empty.")
    if len(data) > MAX_UPLOAD_SIZE:
        raise BadRequestError(
            f"File too large (max {MAX_UPLOAD_SIZE // 1024 // 1024} MB)."
        )

    material = CourseMaterial(
        course_id=course_id,
        title=title.strip(),
        description=(description.strip() if description else None),
        filename=file.filename,
        content_type=file.content_type or "application/pdf",
        size_bytes=len(data),
        data=data,
        uploaded_by_user_id=user_id,
    )
    db.add(material)
    await db.commit()
    await db.refresh(material)
    # Reload with relations for serialization
    fresh = (await db.execute(
        select(CourseMaterial)
        .options(*_list_options())
        .where(CourseMaterial.id == material.id)
    )).unique().scalars().first()
    return _to_dict(fresh)


async def delete_material(
    db: AsyncSession, professor_id: int, material_id: int
) -> None:
    material = (await db.execute(
        select(CourseMaterial).where(CourseMaterial.id == material_id)
    )).unique().scalars().first()
    if not material:
        raise NotFoundError("Material not found")
    if not await professor_teaches_course(db, professor_id, material.course_id):
        raise ForbiddenError("You don't teach this material's course.")
    await db.delete(material)
    await db.commit()


# ── Download ─────────────────────────────────────────────────────────────────

async def get_material_with_data(
    db: AsyncSession, material_id: int
) -> CourseMaterial:
    material = (await db.execute(
        select(CourseMaterial).where(CourseMaterial.id == material_id)
    )).unique().scalars().first()
    if not material:
        raise NotFoundError("Material not found")
    return material
