from pydantic import BaseModel


class RoleChatTurn(BaseModel):
    role: str
    content: str


class RoleChatRequest(BaseModel):
    message: str
    history: list[RoleChatTurn] = []


class RoleChatResponse(BaseModel):
    response: str
    tools_called: int = 0
    processing_time_ms: float = 0
