from datetime import datetime

from pydantic import BaseModel


class ChatRequest(BaseModel):
    message: str
    session_id: str | None = None


class SourceReference(BaseModel):
    document: str
    relevance_score: float


class ChatResponse(BaseModel):
    response: str
    session_id: str
    sources: list[SourceReference] = []
    function_calls_executed: int = 0
    processing_time_ms: float = 0


class ConversationRead(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SessionRead(BaseModel):
    session_id: str
    message_count: int
    last_message_at: datetime
