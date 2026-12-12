from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.portal import PublicPortalResponse
from app.services import workspace_service

router = APIRouter(prefix="/portal", tags=["Public Client Portal"])


@router.get("/{public_token}", response_model=PublicPortalResponse)
def get_public_portal(public_token: str, db: Session = Depends(get_db)):
    return workspace_service.get_public_portal(db, public_token)
