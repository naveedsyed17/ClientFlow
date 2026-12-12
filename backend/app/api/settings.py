from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.auth import OrganizationSummary, OrganizationUpdateRequest
from app.services import auth_service

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.patch("/organization", response_model=OrganizationSummary)
def update_organization(
    payload: OrganizationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = auth_service.update_organization_name(
        db, current_user.organization_id, payload.name
    )
    return OrganizationSummary.model_validate(org)


@router.post("/mcp-token/rotate", response_model=OrganizationSummary)
def rotate_mcp_token(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = auth_service.rotate_mcp_token(db, current_user.organization_id)
    return OrganizationSummary.model_validate(org)
