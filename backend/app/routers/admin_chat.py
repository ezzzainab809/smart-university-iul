import json
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.models.user import User
from app.services import voice_service
from app.services.admin_agent_service import process_admin_message

router = APIRouter(prefix="/api/admin/chat", tags=["Admin Chat"])


class AdminChatMessage(BaseModel):
    role: str
    content: str


class AdminChatRequest(BaseModel):
    message: str
    history: list[AdminChatMessage] = []


class AdminChatResponse(BaseModel):
    response: str
    tools_called: int = 0
    processing_time_ms: float = 0


@router.post("", response_model=AdminChatResponse)
async def admin_chat(
    data: AdminChatRequest,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    result = await process_admin_message(
        db, data.message, [m.model_dump() for m in data.history], user_id=admin.id
    )
    return AdminChatResponse(**result)


@router.post("/voice")
async def admin_chat_voice(
    audio: UploadFile = File(...),
    history: str = Form("[]"),
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Speech-in, speech-out admin chat.

    Headers on the response:
      X-Transcription: what the admin said (URL-encoded)
      X-Response-Text: what the AI replied (URL-encoded)
    Body: mp3 audio of the AI reply.
    """
    audio_bytes = await audio.read()
    transcript = await voice_service.speech_to_text(
        audio_bytes, audio.filename or "audio.webm"
    )

    try:
        history_list = json.loads(history) or []
    except json.JSONDecodeError:
        history_list = []

    result = await process_admin_message(db, transcript, history_list, user_id=admin.id)
    answer_text = result["response"]
    audio_response = await voice_service.text_to_speech(answer_text)

    return Response(
        content=audio_response,
        media_type="audio/mpeg",
        headers={
            "X-Transcription": quote(transcript),
            "X-Response-Text": quote(answer_text),
            "Access-Control-Expose-Headers": "X-Transcription, X-Response-Text",
        },
    )
