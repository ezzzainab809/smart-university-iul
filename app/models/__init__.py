from app.models.announcement import Announcement
from app.models.campus_location import CampusLocation
from app.models.department import Department
from app.models.conversation import ConversationLog
from app.models.course import Course, Prerequisite
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.embedding import RagEmbedding
from app.models.enrollment import StudentEnrollment
from app.models.exam import Exam
from app.models.faq import FAQ
from app.models.financial import FinancialRecord, TuitionFee
from app.models.schedule import Schedule
from app.models.student import Student
from app.models.user import User

__all__ = [
    "Announcement",
    "CampusLocation",
    "ConversationLog",
    "Department",
    "Course",
    "DegreePlan",
    "DegreePlanCourse",
    "Exam",
    "FAQ",
    "FinancialRecord",
    "Prerequisite",
    "RagEmbedding",
    "Schedule",
    "Student",
    "StudentEnrollment",
    "TuitionFee",
    "User",
]
