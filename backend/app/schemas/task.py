from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field

TaskStatus = Literal["To Do", "In Progress", "Completed"]
TaskPriority = Literal["Low", "Medium", "High"]


class TaskCreate(BaseModel):
    workspace_id: str
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    status: TaskStatus = "To Do"
    priority: TaskPriority = "Medium"
    deadline: date | None = None
    assigned_to: str | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    deadline: date | None = None
    assigned_to: str | None = None


class TaskResponse(BaseModel):
    id: str
    organization_id: str
    workspace_id: str
    workspace_name: str
    client_company: str
    title: str
    description: str | None = None
    status: str
    priority: str
    deadline: date | None = None
    assigned_to: str | None = None
    assignee_name: str | None = None
    assignee_email: str | None = None
    created_at: datetime
