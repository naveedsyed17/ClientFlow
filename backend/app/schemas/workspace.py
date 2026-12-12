from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field

WorkspaceStatus = Literal["Draft", "Active", "On Hold", "Completed"]
WorkspaceStage = Literal["Kickoff", "Document Collection", "Implementation", "Review & Launch"]


class WorkspaceCreate(BaseModel):
    client_id: str
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    start_date: date | None = None
    deadline: date | None = None
    status: WorkspaceStatus = "Active"
    current_stage: WorkspaceStage = "Kickoff"
    client_welcome_message: str | None = None
    internal_notes: str | None = None


class WorkspaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    start_date: date | None = None
    deadline: date | None = None
    status: WorkspaceStatus | None = None
    current_stage: WorkspaceStage | None = None
    client_welcome_message: str | None = None
    internal_notes: str | None = None


class WorkspaceClientSummary(BaseModel):
    id: str
    name: str
    email: str
    company: str
    phone: str | None = None

    model_config = {"from_attributes": True}


class WorkspaceTaskItem(BaseModel):
    id: str
    workspace_id: str
    title: str
    description: str | None = None
    status: str
    priority: str
    deadline: date | None = None
    assigned_to: str | None = None
    assignee_name: str | None = None
    assignee_email: str | None = None
    created_at: datetime


class WorkspaceDocumentItem(BaseModel):
    id: str
    workspace_id: str
    document_name: str
    description: str | None = None
    status: str
    created_at: datetime


class WorkspaceSummaryResponse(BaseModel):
    id: str
    organization_id: str
    client_id: str
    client_name: str
    client_company: str
    name: str
    description: str | None = None
    start_date: date | None = None
    deadline: date | None = None
    status: str
    current_stage: str
    is_published: bool
    public_token: str
    portal_url: str
    progress_percentage: int
    total_tasks: int
    completed_tasks: int
    total_documents: int
    completed_documents: int
    created_at: datetime


class WorkspaceDetailResponse(WorkspaceSummaryResponse):
    client_welcome_message: str | None = None
    internal_notes: str | None = None
    client: WorkspaceClientSummary
    tasks: list[WorkspaceTaskItem]
    document_requests: list[WorkspaceDocumentItem]
    assigned_team_members: list[dict]
