from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.task import TaskCreate, TaskResponse, TaskUpdate
from app.services import task_service

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=list[TaskResponse])
def list_tasks(
    workspace_id: str | None = Query(default=None),
    status: str | None = Query(default=None),
    priority: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return task_service.list_tasks(
        db,
        current_user.organization_id,
        workspace_id=workspace_id,
        status_filter=status,
        priority_filter=priority,
    )


@router.post("", response_model=TaskResponse, status_code=201)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return task_service.create_task(
        db,
        current_user.organization_id,
        workspace_id=payload.workspace_id,
        title=payload.title,
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        deadline=payload.deadline,
        assigned_to=payload.assigned_to,
    )


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: str,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    fields = payload.model_fields_set
    return task_service.update_task(
        db,
        current_user.organization_id,
        task_id,
        title=payload.title if "title" in fields else None,
        description=payload.description if "description" in fields else None,
        status=payload.status if "status" in fields else None,
        priority=payload.priority if "priority" in fields else None,
        deadline=payload.deadline if "deadline" in fields else None,
        assigned_to=(payload.assigned_to or "") if "assigned_to" in fields else None,
    )


@router.delete("/{task_id}", status_code=204)
def delete_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task_service.delete_task(db, current_user.organization_id, task_id)
