from pydantic import BaseModel


class AdminStatsResponse(BaseModel):
    total_students: int
    total_courses: int
    total_departments: int
    total_conversations: int
    active_announcements: int
