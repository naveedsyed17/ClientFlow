from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.client import ClientCreate, ClientResponse, ClientUpdate
from app.services import client_service

router = APIRouter(prefix="/clients", tags=["Clients"])


@router.get("", response_model=list[ClientResponse])
def list_clients(
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return client_service.list_clients(db, current_user.organization_id, search=search)


@router.post("", response_model=ClientResponse, status_code=201)
def create_client(
    payload: ClientCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return client_service.create_client(
        db,
        current_user.organization_id,
        name=payload.name,
        email=payload.email,
        company=payload.company,
        phone=payload.phone,
        description=payload.description,
    )


@router.get("/{client_id}", response_model=ClientResponse)
def get_client(
    client_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return client_service.get_client(db, current_user.organization_id, client_id)


@router.patch("/{client_id}", response_model=ClientResponse)
def update_client(
    client_id: str,
    payload: ClientUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return client_service.update_client(
        db,
        current_user.organization_id,
        client_id,
        name=payload.name,
        email=payload.email,
        company=payload.company,
        phone=payload.phone,
        description=payload.description,
    )


@router.delete("/{client_id}", status_code=204)
def delete_client(
    client_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    client_service.delete_client(db, current_user.organization_id, client_id)
