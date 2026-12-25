from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid


class Transaction(BaseModel):
    id: str = ""
    type: str  # "expense" or "income"
    item: str
    amount: float
    category: str
    payment_method: str = "Cash"
    party: Optional[str] = None
    original_text: str
    language: str = "hi-IN"
    timestamp: str = ""
    has_bill: bool = False
    status: str = "paid"  # "paid" or "unpaid"

    def with_defaults(self):
        self.id = str(uuid.uuid4())
        self.timestamp = datetime.now().isoformat()
        return self


class Party(BaseModel):
    id: str = ""
    name: str
    phone: Optional[str] = None
    created_at: str = ""

    def with_defaults(self):
        self.id = str(uuid.uuid4())
        self.created_at = datetime.now().isoformat()
        return self


class TranscribeResponse(BaseModel):
    transcript: str
    language_code: str


class ExtractRequest(BaseModel):
    transcript: str
    language_code: str = "hi-IN"


class ExtractResponse(BaseModel):
    items: list


class SpeakRequest(BaseModel):
    text: str
    language: str = "hi-IN"


class TranslateRequest(BaseModel):
    text: str
    source_language: str = "unknown"
    target_language: str = "en-IN"
