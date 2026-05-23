from datetime import date, datetime

from pydantic import BaseModel


class TuitionFeeCreate(BaseModel):
    department_id: int
    academic_year: str
    per_credit_fee: float
    registration_fee: float = 0
    description: str | None = None


class TuitionFeeRead(BaseModel):
    id: int
    department_id: int
    academic_year: str
    per_credit_fee: float
    registration_fee: float
    description: str | None = None

    model_config = {"from_attributes": True}


class FinancialRecordRead(BaseModel):
    id: int
    student_id: int
    semester: str
    semester_id: int | None = None
    total_amount: float
    paid_amount: float
    due_date: date | None = None
    status: str
    payment_date: datetime | None = None

    model_config = {"from_attributes": True}


class FinancialSummary(BaseModel):
    total_due: float
    total_paid: float
    balance: float
    records: list[FinancialRecordRead]
