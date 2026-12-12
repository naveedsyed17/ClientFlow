from datetime import date
from pydantic import BaseModel


class PortalTaskItem(BaseModel):
    id: str
    title: str
    description: str | None = None
    status: str
    priority: str
    deadline: date | None = None
    assignee_name: str | None = None


class PortalDocumentItem(BaseModel):
    id: str
    document_name: str
    description: str | None = None
    status: str


class PublicPortalResponse(BaseModel):
    workspace_id: str
    organization_name: str
    workspace_name: str
    description: str | None = None
    welcome_message: str | None = None
    client_company: str
    client_contact_name: str
    start_date: date | None = None
    deadline: date | None = None
    status: str
    current_stage: str
    progress_percentage: int
    total_tasks: int
    completed_tasks: int
    pending_requirements_count: int
    tasks: list[PortalTaskItem]
    document_requests: list[PortalDocumentItem]
