from pydantic import BaseModel


class FAQCreate(BaseModel):
    question: str
    answer: str
    category: str


class FAQUpdate(BaseModel):
    question: str | None = None
    answer: str | None = None
    category: str | None = None
    is_active: bool | None = None


class FAQRead(BaseModel):
    id: int
    question: str
    answer: str
    category: str
    is_active: bool

    model_config = {"from_attributes": True}
