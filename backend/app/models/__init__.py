from app.models.attendance import Attendance

from app.models.announcement import Announcement
from app.models.campus_location import CampusLocation
from app.models.conversation import ConversationLog
from app.models.course import Course, Prerequisite
from app.models.course_offered_season import CourseOfferedSeason
from app.models.course_section import CourseSection
from app.models.dean import Dean
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.embedding import RagEmbedding
from app.models.enrollment import StudentEnrollment
from app.models.exam import Exam
from app.models.faculty import Faculty
from app.models.faculty_member import FacultyMember
from app.models.faq import FAQ
from app.models.financial import FinancialRecord, TuitionFee
from app.models.professor import Professor
from app.models.schedule import Schedule
from app.models.semester import Semester
from app.models.student import Student
from app.models.user import User
from app.models.course_material import CourseMaterial  # noqa: F401
__all__ = [
    "Attendance",
    "Announcement",
    "CampusLocation",
    "ConversationLog",
    "Course",
    "CourseOfferedSeason",
    "CourseSection",
    "Dean",
    "DegreePlan",
    "DegreePlanCourse",
    "Department",
    "DepartmentHead",
    "Exam",
    "FAQ",
    "Faculty",
    "FacultyMember",
    "FinancialRecord",
    "Prerequisite",
    "Professor",
    "RagEmbedding",
    "Schedule",
    "Semester",
    "Student",
    "StudentEnrollment",
    "TuitionFee",
    "User",
    "CourseMaterial",
]
