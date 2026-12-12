from datetime import date, datetime
from pydantic import BaseModel


class RecentClientItem(BaseModel):
    id: str
    name: str
    company: str
    email: str
    created_at: datetime


class UpcomingDeadlineItem(BaseModel):
    id: str
    type: str  # "task" or "workspace"
    title: str
    workspace_id: str
    workspace_name: str
    client_company: str
    deadline: date
    status: str
    priority: str | None = None


class DashboardStatsResponse(BaseModel):
    total_clients: int
    active_workspaces: int
    pending_tasks: int
    completed_tasks: int
    total_tasks: int
    overall_completion_percentage: int
    published_workspaces: int
    recent_clients: list[RecentClientItem]
    upcoming_deadlines: list[UpcomingDeadlineItem]
