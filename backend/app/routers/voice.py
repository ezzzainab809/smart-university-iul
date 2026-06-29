import logging
import os
from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.student import Student
from app.models.user import User
from app.schemas.voice import TTSRequest, VoiceTranscriptionResponse
from app.services import chat_service, voice_service

router = APIRouter(prefix="/api/voice", tags=["Voice"])
logger = logging.getLogger(__name__)

# --- TEMP DEBUG: dump the WAV the kiosk sends so we can listen to what the
#     INMP441 actually captured. Set DEBUG_SAVE_AUDIO=0 to disable. Remove once
#     mic capture is confirmed good. ---
_DEBUG_AUDIO_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "debug_recordings")


def _save_debug_audio(audio_bytes: bytes) -> None:
    if os.getenv("DEBUG_SAVE_AUDIO", "1") != "1":
        return
    try:
        os.makedirs(_DEBUG_AUDIO_DIR, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        path = os.path.join(_DEBUG_AUDIO_DIR, f"rec_{stamp}.wav")
        with open(path, "wb") as f:
            f.write(audio_bytes)
        # Also keep a stable "latest" copy for quick playback.
        with open(os.path.join(_DEBUG_AUDIO_DIR, "latest.wav"), "wb") as f:
            f.write(audio_bytes)
        logger.info("Saved debug recording: %s (%d bytes)", path, len(audio_bytes))
    except Exception as e:  # never let debug saving break the request
        logger.warning("Could not save debug audio: %s", e)


@router.post("/chat")
async def voice_chat(
    audio: UploadFile = File(...),
    session_id: str = Form(None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # 1. Speech-to-text
    audio_bytes = await audio.read()
    _save_debug_audio(audio_bytes)
    text = await voice_service.speech_to_text(audio_bytes, audio.filename or "audio.wav")

    # 2. Get student ID if applicable
    student_id = None
    if user.student_profile is not None:
        student_id = user.student_profile.id

    # 3. Chat
    chat_result = await chat_service.chat(
        db, user.id, session_id, text, student_id
    )

    # 4. Text-to-speech
    audio_response = await voice_service.text_to_speech(chat_result["response"])

    return Response(
        content=audio_response,
        media_type="audio/mpeg",
        headers={
            "X-Session-Id": chat_result["session_id"],
            "X-Transcription": text,
        },
    )


@router.post("/chat/public")
async def public_voice_chat(
    audio: UploadFile = File(...),
    session_id: str = Form(None),
    db: AsyncSession = Depends(get_db),
):
    """Public voice chat - no authentication. Only public university functions available."""
    audio_bytes = await audio.read()
    _save_debug_audio(audio_bytes)
    text = await voice_service.speech_to_text(audio_bytes, audio.filename or "audio.wav")

    chat_result = await chat_service.chat(
        db, user_id=0, session_id=session_id, message=text, student_id=None
    )

    audio_response = await voice_service.text_to_speech(chat_result["response"])

    return Response(
        content=audio_response,
        media_type="audio/mpeg",
        headers={
            "X-Session-Id": chat_result["session_id"],
            "X-Transcription": text,
        },
    )


@router.post("/stt", response_model=VoiceTranscriptionResponse)
async def transcribe(
    audio: UploadFile = File(...),
    _: User = Depends(get_current_user),
):
    audio_bytes = await audio.read()
    text = await voice_service.speech_to_text(audio_bytes, audio.filename or "audio.wav")
    return VoiceTranscriptionResponse(text=text)


@router.post("/tts")
async def synthesize(
    data: TTSRequest,
    _: User = Depends(get_current_user),
):
    # Prefer Google Cloud TTS (natural Neural2/WaveNet voices) when configured;
    # otherwise fall back to OpenAI TTS.
    if settings.GOOGLE_TTS_API_KEY:
        audio = await voice_service.google_text_to_speech(data.text, data.language)
    else:
        audio = await voice_service.text_to_speech(data.text, data.voice)
    return Response(content=audio, media_type="audio/mpeg")
