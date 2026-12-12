from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.document_request import (
    DocumentRequestCreate,
    DocumentRequestResponse,
    DocumentRequestUpdate,
)
from app.services import document_service

router = APIRouter(prefix="/documents", tags=["Document Requests"])


@router.post("", response_model=DocumentRequestResponse, status_code=201)
def create_document_request(
    payload: DocumentRequestCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return document_service.create_document_request(
        db,
        current_user.organization_id,
        workspace_id=payload.workspace_id,
        document_name=payload.document_name,
        description=payload.description,
        status=payload.status,
    )


@router.patch("/{doc_id}", response_model=DocumentRequestResponse)
def update_document_request(
    doc_id: str,
    payload: DocumentRequestUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return document_service.update_document_request(
        db,
        current_user.organization_id,
        doc_id,
        document_name=payload.document_name,
        description=payload.description,
        status=payload.status,
    )


@router.delete("/{doc_id}", status_code=204)
def delete_document_request(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document_service.delete_document_request(db, current_user.organization_id, doc_id)
