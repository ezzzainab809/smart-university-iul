from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/smart_university"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Auth
    JWT_SECRET_KEY: str = "change-me-to-a-random-secret"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    RFID_TOKEN_EXPIRE_MINUTES: int = 15

    # OpenAI
    OPENAI_API_KEY: str = ""
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"
    OPENAI_CHAT_MODEL: str = "gpt-4o-mini"

    # Azure Document Intelligence (OCR for scanned PDFs)
    AZURE_DOC_INTEL_ENDPOINT: str = ""
    AZURE_DOC_INTEL_KEY: str = ""

    # RAG
    RAG_CHUNK_SIZE: int = 512
    RAG_CHUNK_OVERLAP: int = 50
    RAG_TOP_K: int = 2
    # Minimum cosine-similarity score for a chunk to be passed to generation.
    # Tuned low for cross-lingual retrieval (English queries vs Arabic-source
    # chunks can score 0.20-0.35 for valid concept matches).
    RAG_MIN_SCORE: float = 0.2
    # CVTS (content trust scoring): minimum trust tier a retrieved chunk must
    # have to reach generation. 1 blocks tier-0 (poisoned content / unverified
    # sources); raise to 2+ to require staff-reviewed or official sources only.
    RAG_MIN_TRUST_TIER: int = 1

    # Agent
    # The chat/agent model is OPENAI_CHAT_MODEL (set via .env, default below).
    AGENT_TEMPERATURE: float = 0.3
    AGENT_MAX_TOKENS: int = 1024
    AGENT_MAX_CONTEXT_TURNS: int = 6
    AGENT_MAX_FUNCTION_DEPTH: int = 5
    AGENT_MAX_RETRIES: int = 3
    UNIVERSITY_NAME: str = "Islamic University of Lebanon"

    # Context-aware conversation (#7) — bounded context for long chats.
    # Recent messages (incl. tool calls/results) replayed verbatim to the model.
    AGENT_HISTORY_WINDOW_MESSAGES: int = 14
    # Once the number of un-summarized stored messages in a session exceeds this,
    # the overflow (everything older than the recent window) is folded into a
    # rolling summary so the prompt size — and latency — stays bounded.
    AGENT_COMPACT_THRESHOLD_MESSAGES: int = 24
    AGENT_SUMMARY_MAX_TOKENS: int = 320

    # Rate limiting (Permission Firewall #3 — caps abuse of the LLM chat path)
    RATE_LIMIT_CHAT: int = 20            # messages per window, per user/IP
    RATE_LIMIT_WINDOW_SECONDS: int = 60

    # HCF — Hybrid Context Fusion, Layer 3 (intent/role-aware routing)
    HCF_ROUTER_ENABLED: bool = True
    # Use the embedding nearest-centroid tier when lexical rules are inconclusive.
    HCF_ROUTER_USE_EMBEDDINGS: bool = True
    # Below this confidence the router widens to the full in-scope toolset
    # instead of a tight intent subset (misclassification safety net).
    HCF_ROUTER_CONFIDENCE_FLOOR: float = 0.45

    # Voice
    WHISPER_MODEL: str = "whisper-1"
    TTS_MODEL: str = "tts-1"
    TTS_VOICE: str = "alloy"
    # Google Cloud Text-to-Speech (used for spoken replies when set; falls back
    # to OpenAI TTS when empty). Just an API key — no service-account file needed.
    GOOGLE_TTS_API_KEY: str = ""

    # CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:3001",
    ]


settings = Settings()
