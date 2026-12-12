from datetime import date
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.models import Task, TeamMember, Workspace
from app.utils.dates import parse_optional_date
from app.utils.errors import NotFoundError, ValidationError

VALID_TASK_STATUSES = {"To Do", "In Progress", "Completed"}
VALID_TASK_PRIORITIES = {"Low", "Medium", "High"}


def _normalize_status(value: str) -> str:
    lookup = {
        "to do": "To Do",
        "todo": "To Do",
        "pending": "To Do",
        "in progress": "In Progress",
        "in_progress": "In Progress",
        "completed": "Completed",
        "done": "Completed",
    }
    normalized = lookup.get(value.strip().lower(), value.strip())
    if normalized not in VALID_TASK_STATUSES:
        raise ValidationError(
            f"Invalid task status '{value}'. Must be one of: To Do, In Progress, Completed."
        )
    return normalized


def _normalize_priority(value: str) -> str:
    lookup = {"low": "Low", "medium": "Medium", "high": "High"}
    normalized = lookup.get(value.strip().lower(), value.strip())
    if normalized not in VALID_TASK_PRIORITIES:
        raise ValidationError(
            f"Invalid task priority '{value}'. Must be one of: Low, Medium, High."
        )
    return normalized


def _resolve_assignee(db: Session, organization_id: str, assigned_to: str | None) -> str | None:
    """Resolve an assignee from team member ID, email, or exact/partial name within the org."""
    if assigned_to is None or not str(assigned_to).strip():
        return None
    ref = str(assigned_to).strip()

    member = db.scalar(
        select(TeamMember).where(
            TeamMember.organization_id == organization_id,
            or_(
                TeamMember.id == ref,
                func.lower(TeamMember.email) == ref.lower(),
                func.lower(TeamMember.name) == ref.lower(),
            ),
        )
    )
    if not member:
        raise NotFoundError(
            f"Team member '{assigned_to}' not found in your organization."
        )
    return member.id


def _serialize_task(task: Task) -> dict:
    return {
        "id": task.id,
        "organization_id": task.organization_id,
        "workspace_id": task.workspace_id,
        "workspace_name": task.workspace.name if task.workspace else "",
        "client_company": task.workspace.client.company if (task.workspace and task.workspace.client) else "",
        "title": task.title,
        "description": task.description,
        "status": task.status,
        "priority": task.priority,
        "deadline": task.deadline,
        "assigned_to": task.assigned_to,
        "assignee_name": task.assignee.name if task.assignee else None,
        "assignee_email": task.assignee.email if task.assignee else None,
        "created_at": task.created_at,
    }


def list_tasks(
    db: Session,
    organization_id: str,
    *,
    workspace_id: str | None = None,
    status_filter: str | None = None,
    priority_filter: str | None = None,
) -> list[dict]:
    if workspace_id:
        ws = db.scalar(
            select(Workspace).where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
        )
        if not ws:
            raise NotFoundError(f"Workspace '{workspace_id}' not found.")

    stmt = (
        select(Task)
        .options(
            joinedload(Task.workspace).joinedload(Workspace.client),
            joinedload(Task.assignee),
        )
        .where(Task.organization_id == organization_id)
        .order_by(Task.created_at.desc())
    )
    if workspace_id:
        stmt = stmt.where(Task.workspace_id == workspace_id)
    if status_filter:
        stmt = stmt.where(Task.status == _normalize_status(status_filter))
    if priority_filter:
        stmt = stmt.where(Task.priority == _normalize_priority(priority_filter))

    tasks = db.scalars(stmt).all()
    return [_serialize_task(t) for t in tasks]


def create_task(
    db: Session,
    organization_id: str,
    *,
    workspace_id: str,
    title: str,
    description: str | None = None,
    status: str = "To Do",
    priority: str = "Medium",
    deadline: str | date | None = None,
    assigned_to: str | None = None,
) -> dict:
    ws = db.scalar(
        select(Workspace).where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
    )
    if not ws:
        raise NotFoundError(f"Workspace '{workspace_id}' not found in your organization.")

    if not title.strip():
        raise ValidationError("Task title cannot be empty.")

    normalized_status = _normalize_status(status)
    normalized_priority = _normalize_priority(priority)
    parsed_deadline = parse_optional_date(deadline, "deadline")
    assignee_id = _resolve_assignee(db, organization_id, assigned_to)

    task = Task(
        organization_id=organization_id,
        workspace_id=ws.id,
        title=title.strip(),
        description=description.strip() if description else None,
        status=normalized_status,
        priority=normalized_priority,
        deadline=parsed_deadline,
        assigned_to=assignee_id,
    )
    db.add(task)
    db.commit()

    created = db.scalar(
        select(Task)
        .options(
            joinedload(Task.workspace).joinedload(Workspace.client),
            joinedload(Task.assignee),
        )
        .where(Task.id == task.id)
    )
    return _serialize_task(created)


def update_task(
    db: Session,
    organization_id: str,
    task_id: str,
    *,
    title: str | None = None,
    description: str | None = None,
    status: str | None = None,
    priority: str | None = None,
    deadline: str | date | None = None,
    assigned_to: str | None = None,
) -> dict:
    task = db.scalar(
        select(Task).where(Task.id == task_id, Task.organization_id == organization_id)
    )
    if not task:
        raise NotFoundError(f"Task '{task_id}' not found.")

    if title is not None:
        if not title.strip():
            raise ValidationError("Task title cannot be empty.")
        task.title = title.strip()
    if description is not None:
        task.description = description.strip() or None
    if status is not None:
        task.status = _normalize_status(status)
    if priority is not None:
        task.priority = _normalize_priority(priority)
    if deadline is not None:
        task.deadline = parse_optional_date(deadline, "deadline")
    if assigned_to is not None:
        task.assigned_to = _resolve_assignee(db, organization_id, assigned_to) if assigned_to != "" else None

    db.commit()

    updated = db.scalar(
        select(Task)
        .options(
            joinedload(Task.workspace).joinedload(Workspace.client),
            joinedload(Task.assignee),
        )
        .where(Task.id == task.id)
    )
    return _serialize_task(updated)


def delete_task(db: Session, organization_id: str, task_id: str) -> None:
    task = db.scalar(
        select(Task).where(Task.id == task_id, Task.organization_id == organization_id)
    )
    if not task:
        raise NotFoundError(f"Task '{task_id}' not found.")
    db.delete(task)
    db.commit()
