from datetime import date
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.models.models import (
    Client,
    DocumentRequest,
    Organization,
    Task,
    Workspace,
    generate_public_token,
)
from app.utils.dates import parse_optional_date
from app.utils.errors import NotFoundError, ValidationError

VALID_WORKSPACE_STATUSES = {"Draft", "Active", "On Hold", "Completed"}
VALID_WORKSPACE_STAGES = {
    "Kickoff",
    "Document Collection",
    "Implementation",
    "Review & Launch",
}


def build_portal_url(public_token: str) -> str:
    settings = get_settings()
    base = settings.FRONTEND_URL.rstrip("/")
    return f"{base}/portal/{public_token}"


def _compute_progress(tasks: list[Task]) -> tuple[int, int, int]:
    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == "Completed")
    percentage = round((completed / total) * 100) if total > 0 else 0
    return percentage, total, completed


def _serialize_workspace_summary(ws: Workspace) -> dict:
    progress, total_tasks, completed_tasks = _compute_progress(ws.tasks)
    total_docs = len(ws.document_requests)
    completed_docs = sum(1 for d in ws.document_requests if d.status in ("Submitted", "Approved"))
    return {
        "id": ws.id,
        "organization_id": ws.organization_id,
        "client_id": ws.client_id,
        "client_name": ws.client.name if ws.client else "",
        "client_company": ws.client.company if ws.client else "",
        "name": ws.name,
        "description": ws.description,
        "start_date": ws.start_date,
        "deadline": ws.deadline,
        "status": ws.status,
        "current_stage": ws.current_stage,
        "is_published": ws.is_published,
        "public_token": ws.public_token,
        "portal_url": build_portal_url(ws.public_token),
        "progress_percentage": progress,
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "total_documents": total_docs,
        "completed_documents": completed_docs,
        "created_at": ws.created_at,
    }


def _serialize_workspace_detail(ws: Workspace) -> dict:
    summary = _serialize_workspace_summary(ws)
    sorted_tasks = sorted(ws.tasks, key=lambda t: (t.deadline or date.max, t.created_at))
    sorted_docs = sorted(ws.document_requests, key=lambda d: d.created_at)

    assigned_members_map: dict[str, dict] = {}
    task_items = []
    for t in sorted_tasks:
        assignee = t.assignee
        if assignee and assignee.id not in assigned_members_map:
            assigned_members_map[assignee.id] = {
                "id": assignee.id,
                "name": assignee.name,
                "email": assignee.email,
                "role": assignee.role,
            }
        task_items.append(
            {
                "id": t.id,
                "workspace_id": t.workspace_id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "priority": t.priority,
                "deadline": t.deadline,
                "assigned_to": t.assigned_to,
                "assignee_name": assignee.name if assignee else None,
                "assignee_email": assignee.email if assignee else None,
                "created_at": t.created_at,
            }
        )

    doc_items = [
        {
            "id": d.id,
            "workspace_id": d.workspace_id,
            "document_name": d.document_name,
            "description": d.description,
            "status": d.status,
            "created_at": d.created_at,
        }
        for d in sorted_docs
    ]

    summary.update(
        {
            "client_welcome_message": ws.client_welcome_message,
            "internal_notes": ws.internal_notes,
            "client": {
                "id": ws.client.id,
                "name": ws.client.name,
                "email": ws.client.email,
                "company": ws.client.company,
                "phone": ws.client.phone,
            },
            "tasks": task_items,
            "document_requests": doc_items,
            "assigned_team_members": list(assigned_members_map.values()),
        }
    )
    return summary


def list_workspaces(
    db: Session,
    organization_id: str,
    *,
    client_id: str | None = None,
    status_filter: str | None = None,
) -> list[dict]:
    stmt = (
        select(Workspace)
        .options(
            joinedload(Workspace.client),
            joinedload(Workspace.tasks),
            joinedload(Workspace.document_requests),
        )
        .where(Workspace.organization_id == organization_id)
        .order_by(Workspace.created_at.desc())
    )
    if client_id:
        stmt = stmt.where(Workspace.client_id == client_id)
    if status_filter:
        stmt = stmt.where(Workspace.status == status_filter)
    workspaces = db.scalars(stmt).unique().all()
    return [_serialize_workspace_summary(ws) for ws in workspaces]


def get_workspace_detail(db: Session, organization_id: str, workspace_id: str) -> dict:
    ws = db.scalar(
        select(Workspace)
        .options(
            joinedload(Workspace.client),
            joinedload(Workspace.tasks).joinedload(Task.assignee),
            joinedload(Workspace.document_requests),
        )
        .where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
    )
    if not ws:
        raise NotFoundError(f"Workspace '{workspace_id}' not found.")
    return _serialize_workspace_detail(ws)


def create_workspace(
    db: Session,
    organization_id: str,
    *,
    client_id: str,
    name: str,
    description: str | None = None,
    start_date: str | date | None = None,
    deadline: str | date | None = None,
    status: str = "Active",
    current_stage: str = "Kickoff",
    client_welcome_message: str | None = None,
    internal_notes: str | None = None,
) -> dict:
    client = db.scalar(
        select(Client).where(Client.id == client_id, Client.organization_id == organization_id)
    )
    if not client:
        raise NotFoundError(f"Client '{client_id}' not found in your organization.")

    if not name.strip():
        raise ValidationError("Workspace name cannot be empty.")
    if status not in VALID_WORKSPACE_STATUSES:
        raise ValidationError(f"Invalid status '{status}'. Must be one of: {', '.join(sorted(VALID_WORKSPACE_STATUSES))}.")
    if current_stage not in VALID_WORKSPACE_STAGES:
        raise ValidationError(f"Invalid stage '{current_stage}'. Must be one of: {', '.join(sorted(VALID_WORKSPACE_STAGES))}.")

    parsed_start = parse_optional_date(start_date, "start_date") or date.today()
    parsed_deadline = parse_optional_date(deadline, "deadline")

    if parsed_deadline and parsed_start and parsed_deadline < parsed_start:
        raise ValidationError("Workspace deadline cannot be earlier than start_date.")

    default_welcome = (
        f"Welcome, {client.name}! We have prepared this onboarding portal for {client.company} "
        "so you can track tasks, requested documents, and key milestones."
    )

    ws = Workspace(
        organization_id=organization_id,
        client_id=client.id,
        name=name.strip(),
        description=description.strip() if description else None,
        start_date=parsed_start,
        deadline=parsed_deadline,
        status=status,
        current_stage=current_stage,
        client_welcome_message=client_welcome_message.strip() if client_welcome_message else default_welcome,
        internal_notes=internal_notes.strip() if internal_notes else None,
        is_published=False,
        public_token=generate_public_token(),
    )
    db.add(ws)
    db.commit()
    return get_workspace_detail(db, organization_id, ws.id)


def update_workspace(
    db: Session,
    organization_id: str,
    workspace_id: str,
    *,
    name: str | None = None,
    description: str | None = None,
    start_date: str | date | None = None,
    deadline: str | date | None = None,
    status: str | None = None,
    current_stage: str | None = None,
    client_welcome_message: str | None = None,
    internal_notes: str | None = None,
) -> dict:
    ws = db.scalar(
        select(Workspace).where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
    )
    if not ws:
        raise NotFoundError(f"Workspace '{workspace_id}' not found.")

    if name is not None:
        if not name.strip():
            raise ValidationError("Workspace name cannot be empty.")
        ws.name = name.strip()
    if description is not None:
        ws.description = description.strip() or None
    if start_date is not None:
        ws.start_date = parse_optional_date(start_date, "start_date")
    if deadline is not None:
        ws.deadline = parse_optional_date(deadline, "deadline")
    if status is not None:
        if status not in VALID_WORKSPACE_STATUSES:
            raise ValidationError(f"Invalid status '{status}'.")
        ws.status = status
    if current_stage is not None:
        if current_stage not in VALID_WORKSPACE_STAGES:
            raise ValidationError(f"Invalid stage '{current_stage}'.")
        ws.current_stage = current_stage
    if client_welcome_message is not None:
        ws.client_welcome_message = client_welcome_message.strip() or None
    if internal_notes is not None:
        ws.internal_notes = internal_notes.strip() or None

    if ws.deadline and ws.start_date and ws.deadline < ws.start_date:
        raise ValidationError("Workspace deadline cannot be earlier than start_date.")

    db.commit()
    return get_workspace_detail(db, organization_id, ws.id)


def set_workspace_publish_state(
    db: Session,
    organization_id: str,
    workspace_id: str,
    *,
    is_published: bool,
) -> dict:
    ws = db.scalar(
        select(Workspace).where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
    )
    if not ws:
        raise NotFoundError(f"Workspace '{workspace_id}' not found.")
    ws.is_published = is_published
    if not ws.public_token:
        ws.public_token = generate_public_token()
    db.commit()
    return get_workspace_detail(db, organization_id, ws.id)


def delete_workspace(db: Session, organization_id: str, workspace_id: str) -> None:
    ws = db.scalar(
        select(Workspace).where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
    )
    if not ws:
        raise NotFoundError(f"Workspace '{workspace_id}' not found.")
    db.delete(ws)
    db.commit()


def get_public_portal(db: Session, public_token: str) -> dict:
    """Return ONLY client-safe onboarding fields for a published workspace."""
    ws = db.scalar(
        select(Workspace)
        .options(
            joinedload(Workspace.organization),
            joinedload(Workspace.client),
            joinedload(Workspace.tasks).joinedload(Task.assignee),
            joinedload(Workspace.document_requests),
        )
        .where(Workspace.public_token == public_token, Workspace.is_published.is_(True))
    )
    if not ws:
        raise NotFoundError("This client onboarding portal is not available or has not been published.")

    progress, total_tasks, completed_tasks = _compute_progress(ws.tasks)
    pending_tasks = sum(1 for t in ws.tasks if t.status != "Completed")
    pending_docs = sum(1 for d in ws.document_requests if d.status == "Pending")

    sorted_tasks = sorted(ws.tasks, key=lambda t: (t.deadline or date.max, t.created_at))
    sorted_docs = sorted(ws.document_requests, key=lambda d: d.created_at)

    return {
        "workspace_id": ws.id,
        "organization_name": ws.organization.name if ws.organization else "ClientFlow",
        "workspace_name": ws.name,
        "description": ws.description,
        "welcome_message": ws.client_welcome_message,
        "client_company": ws.client.company if ws.client else "",
        "client_contact_name": ws.client.name if ws.client else "",
        "start_date": ws.start_date,
        "deadline": ws.deadline,
        "status": ws.status,
        "current_stage": ws.current_stage,
        "progress_percentage": progress,
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "pending_requirements_count": pending_tasks + pending_docs,
        "tasks": [
            {
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "priority": t.priority,
                "deadline": t.deadline,
                "assignee_name": t.assignee.name if t.assignee else None,
            }
            for t in sorted_tasks
        ],
        "document_requests": [
            {
                "id": d.id,
                "document_name": d.document_name,
                "description": d.description,
                "status": d.status,
            }
            for d in sorted_docs
        ],
    }
