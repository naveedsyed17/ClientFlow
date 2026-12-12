from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class ClientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    email: EmailStr
    company: str = Field(..., min_length=1, max_length=200)
    phone: str | None = Field(default=None, max_length=50)
    description: str | None = None


class ClientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    email: EmailStr | None = None
    company: str | None = Field(default=None, min_length=1, max_length=200)
    phone: str | None = Field(default=None, max_length=50)
    description: str | None = None


class ClientResponse(BaseModel):
    id: str
    organization_id: str
    name: str
    email: str
    company: str
    phone: str | None = None
    description: str | None = None
    created_at: datetime
    workspace_count: int = 0

    model_config = {"from_attributes": True}
