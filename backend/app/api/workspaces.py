from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.workspace import (
    WorkspaceCreate,
    WorkspaceDetailResponse,
    WorkspaceSummaryResponse,
    WorkspaceUpdate,
)
from app.services import workspace_service

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])


@router.get("", response_model=list[WorkspaceSummaryResponse])
def list_workspaces(
    client_id: str | None = Query(default=None),
    status: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return workspace_service.list_workspaces(
        db,
        current_user.organization_id,
        client_id=client_id,
        status_filter=status,
    )


@router.post("", response_model=WorkspaceDetailResponse, status_code=201)
def create_workspace(
    payload: WorkspaceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return workspace_service.create_workspace(
        db,
        current_user.organization_id,
        client_id=payload.client_id,
        name=payload.name,
        description=payload.description,
        start_date=payload.start_date,
        deadline=payload.deadline,
        status=payload.status,
        current_stage=payload.current_stage,
        client_welcome_message=payload.client_welcome_message,
        internal_notes=payload.internal_notes,
    )


@router.get("/{workspace_id}", response_model=WorkspaceDetailResponse)
def get_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return workspace_service.get_workspace_detail(
        db, current_user.organization_id, workspace_id
    )


@router.patch("/{workspace_id}", response_model=WorkspaceDetailResponse)
def update_workspace(
    workspace_id: str,
    payload: WorkspaceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return workspace_service.update_workspace(
        db,
        current_user.organization_id,
        workspace_id,
        name=payload.name,
        description=payload.description,
        start_date=payload.start_date,
        deadline=payload.deadline,
        status=payload.status,
        current_stage=payload.current_stage,
        client_welcome_message=payload.client_welcome_message,
        internal_notes=payload.internal_notes,
    )


@router.post("/{workspace_id}/publish", response_model=WorkspaceDetailResponse)
def publish_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return workspace_service.set_workspace_publish_state(
        db, current_user.organization_id, workspace_id, is_published=True
    )


@router.post("/{workspace_id}/unpublish", response_model=WorkspaceDetailResponse)
def unpublish_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return workspace_service.set_workspace_publish_state(
        db, current_user.organization_id, workspace_id, is_published=False
    )


@router.delete("/{workspace_id}", status_code=204)
def delete_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workspace_service.delete_workspace(db, current_user.organization_id, workspace_id)
