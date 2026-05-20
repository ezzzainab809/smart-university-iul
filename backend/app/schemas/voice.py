from pydantic import BaseModel


class VoiceTranscriptionResponse(BaseModel):
    text: str


class TTSRequest(BaseModel):
    text: str
    voice: str = "alloy"
