from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth.security import create_access_token, hash_password, verify_password
from app.models.models import Organization, TeamMember, User, generate_mcp_token
from app.utils.errors import ConflictError, UnauthorizedError


def register_user(
    db: Session,
    *,
    name: str,
    email: str,
    password: str,
    organization_name: str,
) -> tuple[User, str]:
    """Register a new user and organization, returning (user, jwt_token)."""
    normalized_email = email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing:
        raise ConflictError("An account with this email already exists.")

    org = Organization(name=organization_name.strip())
    db.add(org)
    db.flush()

    user = User(
        name=name.strip(),
        email=normalized_email,
        password_hash=hash_password(password),
        organization_id=org.id,
    )
    db.add(user)

    # Also add the registering owner as the initial team member so tasks can be assigned right away
    owner_member = TeamMember(
        organization_id=org.id,
        name=name.strip(),
        email=normalized_email,
        role="Account Owner",
    )
    db.add(owner_member)
    db.commit()

    user = db.scalar(
        select(User).options(joinedload(User.organization)).where(User.id == user.id)
    )
    token = create_access_token(user.id, org.id, user.email)
    return user, token


def authenticate_user(db: Session, *, email: str, password: str) -> tuple[User, str]:
    """Authenticate an existing user by email and password."""
    normalized_email = email.strip().lower()
    user = db.scalar(
        select(User).options(joinedload(User.organization)).where(User.email == normalized_email)
    )
    if not user or not verify_password(password, user.password_hash):
        raise UnauthorizedError("Invalid email or password.")

    token = create_access_token(user.id, user.organization_id, user.email)
    return user, token


def rotate_mcp_token(db: Session, organization_id: str) -> Organization:
    """Rotate the organization's remote MCP API token."""
    org = db.scalar(select(Organization).where(Organization.id == organization_id))
    if not org:
        raise UnauthorizedError("Organization not found.")
    org.mcp_token = generate_mcp_token()
    db.commit()
    db.refresh(org)
    return org


def update_organization_name(db: Session, organization_id: str, name: str) -> Organization:
    org = db.scalar(select(Organization).where(Organization.id == organization_id))
    if not org:
        raise UnauthorizedError("Organization not found.")
    org.name = name.strip()
    db.commit()
    db.refresh(org)
    return org
