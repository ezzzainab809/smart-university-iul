import base64
import logging
import re
from io import BytesIO

import httpx
from openai import AsyncOpenAI, APIError

from app.config import settings
from app.core.exceptions import BadRequestError

logger = logging.getLogger(__name__)
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

# Google Cloud Text-to-Speech REST endpoint (API-key auth, no service account).
_GOOGLE_TTS_URL = "https://texttospeech.googleapis.com/v1/text:synthesize"
# Natural Neural2 / WaveNet voices per language, keyed by the 2-letter prefix of
# the browser speechLang (e.g. "en-US" -> "en").
_GOOGLE_VOICES: dict[str, tuple[str, str]] = {
    "en": ("en-US", "en-US-Neural2-C"),
    "ar": ("ar-XA", "ar-XA-Wavenet-B"),
    "fr": ("fr-FR", "fr-FR-Neural2-A"),
}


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


async def google_text_to_speech(text: str, language: str = "en") -> bytes:
    """Synthesize speech with Google Cloud TTS (natural Neural2/WaveNet voices).

    `language` is the browser speechLang or its 2-letter prefix (en / ar / fr).
    Returns MP3 bytes. Raises if GOOGLE_TTS_API_KEY isn't configured.
    """
    if not text:
        raise BadRequestError(detail="No text provided for speech synthesis.")
    if not settings.GOOGLE_TTS_API_KEY:
        raise BadRequestError(detail="Google Text-to-Speech is not configured.")
    text = strip_markdown(text)
    lang_code, voice_name = _GOOGLE_VOICES.get(
        (language or "en")[:2].lower(), _GOOGLE_VOICES["en"]
    )
    payload = {
        "input": {"text": text},
        "voice": {"languageCode": lang_code, "name": voice_name},
        "audioConfig": {"audioEncoding": "MP3", "speakingRate": 1.0},
    }
    try:
        async with httpx.AsyncClient(timeout=30) as http:
            resp = await http.post(
                _GOOGLE_TTS_URL,
                params={"key": settings.GOOGLE_TTS_API_KEY},
                json=payload,
            )
    except httpx.HTTPError as e:
        logger.error("Google TTS request failed: %s", e)
        raise BadRequestError(detail="Text-to-speech service is temporarily unavailable.")
    if resp.status_code != 200:
        logger.error("Google TTS error %s: %s", resp.status_code, resp.text[:300])
        raise BadRequestError(detail="Text-to-speech service is temporarily unavailable.")
    audio_b64 = resp.json().get("audioContent")
    if not audio_b64:
        raise BadRequestError(detail="Text-to-speech returned no audio.")
    return base64.b64decode(audio_b64)
