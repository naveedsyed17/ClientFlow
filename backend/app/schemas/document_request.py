from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

DocumentStatus = Literal["Pending", "Submitted", "Approved"]


class DocumentRequestCreate(BaseModel):
    workspace_id: str
    document_name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    status: DocumentStatus = "Pending"


class DocumentRequestUpdate(BaseModel):
    document_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    status: DocumentStatus | None = None


class DocumentRequestResponse(BaseModel):
    id: str
    organization_id: str
    workspace_id: str
    document_name: str
    description: str | None = None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
