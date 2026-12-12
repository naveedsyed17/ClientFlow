from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class TeamMemberCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    email: EmailStr
    role: str | None = Field(default=None, max_length=120)


class TeamMemberUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    email: EmailStr | None = None
    role: str | None = Field(default=None, max_length=120)


class TeamMemberResponse(BaseModel):
    id: str
    organization_id: str
    name: str
    email: str
    role: str | None = None
    assigned_tasks_count: int = 0
    completed_tasks_count: int = 0
    created_at: datetime
