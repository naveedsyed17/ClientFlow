from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.models import TeamMember
from app.utils.errors import ConflictError, NotFoundError, ValidationError


def _serialize_member(member: TeamMember) -> dict:
    assigned_count = len(member.tasks)
    completed_count = sum(1 for t in member.tasks if t.status == "Completed")
    return {
        "id": member.id,
        "organization_id": member.organization_id,
        "name": member.name,
        "email": member.email,
        "role": member.role,
        "assigned_tasks_count": assigned_count,
        "completed_tasks_count": completed_count,
        "created_at": member.created_at,
    }


def list_team_members(db: Session, organization_id: str) -> list[dict]:
    members = db.scalars(
        select(TeamMember)
        .options(joinedload(TeamMember.tasks))
        .where(TeamMember.organization_id == organization_id)
        .order_by(TeamMember.created_at.asc())
    ).unique().all()
    return [_serialize_member(m) for m in members]


def create_team_member(
    db: Session,
    organization_id: str,
    *,
    name: str,
    email: str,
    role: str | None = None,
) -> dict:
    if not name.strip() or not email.strip():
        raise ValidationError("Team member name and email are required.")
    normalized_email = email.strip().lower()

    existing = db.scalar(
        select(TeamMember).where(
            TeamMember.organization_id == organization_id,
            TeamMember.email == normalized_email,
        )
    )
    if existing:
        raise ConflictError(f"Team member with email '{normalized_email}' already exists in your organization.")

    member = TeamMember(
        organization_id=organization_id,
        name=name.strip(),
        email=normalized_email,
        role=role.strip() if role else None,
    )
    db.add(member)
    db.commit()

    created = db.scalar(
        select(TeamMember).options(joinedload(TeamMember.tasks)).where(TeamMember.id == member.id)
    )
    return _serialize_member(created)


def update_team_member(
    db: Session,
    organization_id: str,
    member_id: str,
    *,
    name: str | None = None,
    email: str | None = None,
    role: str | None = None,
) -> dict:
    member = db.scalar(
        select(TeamMember)
        .options(joinedload(TeamMember.tasks))
        .where(TeamMember.id == member_id, TeamMember.organization_id == organization_id)
    )
    if not member:
        raise NotFoundError(f"Team member '{member_id}' not found.")

    if name is not None:
        if not name.strip():
            raise ValidationError("Name cannot be empty.")
        member.name = name.strip()
    if email is not None:
        normalized_email = email.strip().lower()
        conflict = db.scalar(
            select(TeamMember).where(
                TeamMember.organization_id == organization_id,
                TeamMember.email == normalized_email,
                TeamMember.id != member_id,
            )
        )
        if conflict:
            raise ConflictError("Another team member already uses this email.")
        member.email = normalized_email
    if role is not None:
        member.role = role.strip() or None

    db.commit()
    db.refresh(member)
    return _serialize_member(member)


def delete_team_member(db: Session, organization_id: str, member_id: str) -> None:
    member = db.scalar(
        select(TeamMember).where(TeamMember.id == member_id, TeamMember.organization_id == organization_id)
    )
    if not member:
        raise NotFoundError(f"Team member '{member_id}' not found.")
    db.delete(member)
    db.commit()
