from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.models import Client, Workspace
from app.utils.errors import NotFoundError, ValidationError


def _serialize_client(client: Client, workspace_count: int = 0) -> dict:
    return {
        "id": client.id,
        "organization_id": client.organization_id,
        "name": client.name,
        "email": client.email,
        "company": client.company,
        "phone": client.phone,
        "description": client.description,
        "created_at": client.created_at,
        "workspace_count": workspace_count,
    }


def list_clients(db: Session, organization_id: str, search: str | None = None) -> list[dict]:
    stmt = (
        select(Client, func.count(Workspace.id).label("workspace_count"))
        .outerjoin(Workspace, (Workspace.client_id == Client.id) & (Workspace.organization_id == organization_id))
        .where(Client.organization_id == organization_id)
        .group_by(Client.id)
        .order_by(Client.created_at.desc())
    )
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Client.name.ilike(term),
                Client.company.ilike(term),
                Client.email.ilike(term),
            )
        )
    rows = db.execute(stmt).all()
    return [_serialize_client(client, int(count or 0)) for client, count in rows]


def get_client(db: Session, organization_id: str, client_id: str) -> dict:
    row = db.execute(
        select(Client, func.count(Workspace.id).label("workspace_count"))
        .outerjoin(Workspace, (Workspace.client_id == Client.id) & (Workspace.organization_id == organization_id))
        .where(Client.id == client_id, Client.organization_id == organization_id)
        .group_by(Client.id)
    ).first()
    if not row:
        raise NotFoundError(f"Client '{client_id}' not found.")
    client, count = row
    return _serialize_client(client, int(count or 0))


def create_client(
    db: Session,
    organization_id: str,
    *,
    name: str,
    email: str,
    company: str,
    phone: str | None = None,
    description: str | None = None,
) -> dict:
    if not name.strip() or not email.strip() or not company.strip():
        raise ValidationError("Client name, email, and company are required.")

    client = Client(
        organization_id=organization_id,
        name=name.strip(),
        email=email.strip().lower(),
        company=company.strip(),
        phone=phone.strip() if phone else None,
        description=description.strip() if description else None,
    )
    db.add(client)
    db.commit()
    db.refresh(client)
    return _serialize_client(client, 0)


def update_client(
    db: Session,
    organization_id: str,
    client_id: str,
    *,
    name: str | None = None,
    email: str | None = None,
    company: str | None = None,
    phone: str | None = None,
    description: str | None = None,
) -> dict:
    client = db.scalar(
        select(Client).where(Client.id == client_id, Client.organization_id == organization_id)
    )
    if not client:
        raise NotFoundError(f"Client '{client_id}' not found.")

    if name is not None:
        if not name.strip():
            raise ValidationError("Client name cannot be empty.")
        client.name = name.strip()
    if email is not None:
        if not email.strip():
            raise ValidationError("Client email cannot be empty.")
        client.email = email.strip().lower()
    if company is not None:
        if not company.strip():
            raise ValidationError("Company name cannot be empty.")
        client.company = company.strip()
    if phone is not None:
        client.phone = phone.strip() or None
    if description is not None:
        client.description = description.strip() or None

    db.commit()
    return get_client(db, organization_id, client.id)


def delete_client(db: Session, organization_id: str, client_id: str) -> None:
    client = db.scalar(
        select(Client).where(Client.id == client_id, Client.organization_id == organization_id)
    )
    if not client:
        raise NotFoundError(f"Client '{client_id}' not found.")
    db.delete(client)
    db.commit()
