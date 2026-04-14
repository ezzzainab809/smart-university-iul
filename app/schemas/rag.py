from pydantic import BaseModel


class DocumentIngestRequest(BaseModel):
    content: str
    source: str
    metadata: dict = {}


class DocumentIngestResponse(BaseModel):
    chunks_created: int
    source: str


class SearchResult(BaseModel):
    content: str
    source: str
    score: float
    metadata: dict = {}


class SearchRequest(BaseModel):
    query: str
    top_k: int = 5
