from datetime import date
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.models import Client, Task, Workspace


def get_dashboard_stats(db: Session, organization_id: str) -> dict:
    total_clients = db.scalar(
        select(func.count(Client.id)).where(Client.organization_id == organization_id)
    ) or 0

    workspaces = db.scalars(
        select(Workspace)
        .options(joinedload(Workspace.client))
        .where(Workspace.organization_id == organization_id)
    ).all()

    active_workspaces = sum(1 for w in workspaces if w.status == "Active")
    published_workspaces = sum(1 for w in workspaces if w.is_published)

    tasks = db.scalars(
        select(Task)
        .options(joinedload(Task.workspace).joinedload(Workspace.client))
        .where(Task.organization_id == organization_id)
    ).all()

    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t.status == "Completed")
    pending_tasks = total_tasks - completed_tasks
    overall_completion = round((completed_tasks / total_tasks) * 100) if total_tasks > 0 else 0

    recent_clients = db.scalars(
        select(Client)
        .where(Client.organization_id == organization_id)
        .order_by(Client.created_at.desc())
        .limit(5)
    ).all()

    upcoming: list[dict] = []
    for t in tasks:
        if t.deadline and t.status != "Completed":
            upcoming.append(
                {
                    "id": t.id,
                    "type": "task",
                    "title": t.title,
                    "workspace_id": t.workspace_id,
                    "workspace_name": t.workspace.name if t.workspace else "",
                    "client_company": t.workspace.client.company if (t.workspace and t.workspace.client) else "",
                    "deadline": t.deadline,
                    "status": t.status,
                    "priority": t.priority,
                }
            )
    for w in workspaces:
        if w.deadline and w.status != "Completed":
            upcoming.append(
                {
                    "id": w.id,
                    "type": "workspace",
                    "title": f"Target completion: {w.name}",
                    "workspace_id": w.id,
                    "workspace_name": w.name,
                    "client_company": w.client.company if w.client else "",
                    "deadline": w.deadline,
                    "status": w.status,
                    "priority": None,
                }
            )

    upcoming.sort(key=lambda item: item["deadline"] or date.max)

    return {
        "total_clients": int(total_clients),
        "active_workspaces": active_workspaces,
        "pending_tasks": pending_tasks,
        "completed_tasks": completed_tasks,
        "total_tasks": total_tasks,
        "overall_completion_percentage": overall_completion,
        "published_workspaces": published_workspaces,
        "recent_clients": [
            {
                "id": c.id,
                "name": c.name,
                "company": c.company,
                "email": c.email,
                "created_at": c.created_at,
            }
            for c in recent_clients
        ],
        "upcoming_deadlines": upcoming[:8],
    }
