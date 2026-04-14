import logging
import re
from io import BytesIO

from openai import AsyncOpenAI, APIError

from app.config import settings
from app.core.exceptions import BadRequestError

logger = logging.getLogger(__name__)
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


async def speech_to_text(audio_bytes: bytes, filename: str = "audio.wav") -> str:
    if not audio_bytes:
        raise BadRequestError(detail="Audio file is empty.")
    audio_file = BytesIO(audio_bytes)
    audio_file.name = filename

    try:
        transcript = await client.audio.transcriptions.create(
            model=settings.WHISPER_MODEL,
            file=audio_file,
        )
    except APIError as e:
        logger.error("OpenAI STT API error: %s", e)
        raise BadRequestError(detail="Speech-to-text service is temporarily unavailable.")
    return transcript.text


def strip_markdown(text: str) -> str:
    text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)  # **bold**
    text = re.sub(r'\*(.+?)\*', r'\1', text)       # *italic*
    text = re.sub(r'__(.+?)__', r'\1', text)       # __bold__
    text = re.sub(r'_(.+?)_', r'\1', text)         # _italic_
    text = re.sub(r'`(.+?)`', r'\1', text)         # `code`
    text = re.sub(r'^#{1,6}\s+', '', text, flags=re.MULTILINE)  # # headings
    text = re.sub(r'^\s*[-*+]\s+', '- ', text, flags=re.MULTILINE)  # bullet normalization
    text = re.sub(r'^\s*\d+\.\s+', '', text, flags=re.MULTILINE)  # numbered lists
    text = re.sub(r'\[(.+?)\]\(.+?\)', r'\1', text)  # [link](url)
    text = re.sub(r'\n{3,}', '\n\n', text)  # excessive newlines
    return text.strip()


async def text_to_speech(
    text: str, voice: str = settings.TTS_VOICE
) -> bytes:
    if not text:
        raise BadRequestError(detail="No text provided for speech synthesis.")
    text = strip_markdown(text)
    try:
        response = await client.audio.speech.create(
            model=settings.TTS_MODEL,
            voice=voice,
            input=text,
            response_format="mp3",
        )
    except APIError as e:
        logger.error("OpenAI TTS API error: %s", e)
        raise BadRequestError(detail="Text-to-speech service is temporarily unavailable.")
    return response.read()
