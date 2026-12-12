from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import DocumentRequest, Workspace
from app.utils.errors import NotFoundError, ValidationError

VALID_DOC_STATUSES = {"Pending", "Submitted", "Approved"}


def create_document_request(
    db: Session,
    organization_id: str,
    *,
    workspace_id: str,
    document_name: str,
    description: str | None = None,
    status: str = "Pending",
) -> DocumentRequest:
    ws = db.scalar(
        select(Workspace).where(Workspace.id == workspace_id, Workspace.organization_id == organization_id)
    )
    if not ws:
        raise NotFoundError(f"Workspace '{workspace_id}' not found in your organization.")

    if not document_name.strip():
        raise ValidationError("Document name cannot be empty.")
    if status not in VALID_DOC_STATUSES:
        raise ValidationError(f"Invalid document status '{status}'.")

    doc = DocumentRequest(
        organization_id=organization_id,
        workspace_id=ws.id,
        document_name=document_name.strip(),
        description=description.strip() if description else None,
        status=status,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def update_document_request(
    db: Session,
    organization_id: str,
    doc_id: str,
    *,
    document_name: str | None = None,
    description: str | None = None,
    status: str | None = None,
) -> DocumentRequest:
    doc = db.scalar(
        select(DocumentRequest).where(
            DocumentRequest.id == doc_id,
            DocumentRequest.organization_id == organization_id,
        )
    )
    if not doc:
        raise NotFoundError(f"Document request '{doc_id}' not found.")

    if document_name is not None:
        if not document_name.strip():
            raise ValidationError("Document name cannot be empty.")
        doc.document_name = document_name.strip()
    if description is not None:
        doc.description = description.strip() or None
    if status is not None:
        if status not in VALID_DOC_STATUSES:
            raise ValidationError(f"Invalid document status '{status}'.")
        doc.status = status

    db.commit()
    db.refresh(doc)
    return doc


def delete_document_request(db: Session, organization_id: str, doc_id: str) -> None:
    doc = db.scalar(
        select(DocumentRequest).where(
            DocumentRequest.id == doc_id,
            DocumentRequest.organization_id == organization_id,
        )
    )
    if not doc:
        raise NotFoundError(f"Document request '{doc_id}' not found.")
    db.delete(doc)
    db.commit()
