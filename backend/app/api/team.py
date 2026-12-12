from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.team import TeamMemberCreate, TeamMemberResponse, TeamMemberUpdate
from app.services import team_service

router = APIRouter(prefix="/team", tags=["Team"])


@router.get("", response_model=list[TeamMemberResponse])
def list_team_members(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return team_service.list_team_members(db, current_user.organization_id)


@router.post("", response_model=TeamMemberResponse, status_code=201)
def create_team_member(
    payload: TeamMemberCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return team_service.create_team_member(
        db,
        current_user.organization_id,
        name=payload.name,
        email=payload.email,
        role=payload.role,
    )


@router.patch("/{member_id}", response_model=TeamMemberResponse)
def update_team_member(
    member_id: str,
    payload: TeamMemberUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return team_service.update_team_member(
        db,
        current_user.organization_id,
        member_id,
        name=payload.name,
        email=payload.email,
        role=payload.role,
    )


@router.delete("/{member_id}", status_code=204)
def delete_team_member(
    member_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    team_service.delete_team_member(db, current_user.organization_id, member_id)
