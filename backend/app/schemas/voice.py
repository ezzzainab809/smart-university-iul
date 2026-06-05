from pydantic import BaseModel


class VoiceTranscriptionResponse(BaseModel):
    text: str


class TTSRequest(BaseModel):
    text: str
    voice: str = "alloy"        # used only by the OpenAI fallback
    language: str = "en"        # en / ar / fr — picks the Google voice
