from datetime import date, timedelta
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import hash_password
from app.models.models import (
    Client,
    DocumentRequest,
    Organization,
    Task,
    TeamMember,
    User,
    Workspace,
)

DEMO_EMAIL = "demo@clientflow.app"
DEMO_PASSWORD = "DemoUser123!"
DEMO_MCP_TOKEN = "cf_mcp_demo_acme_studio_9f4b2c8e1a7d"


def seed_demo_data(db: Session) -> None:
    """Seed a small, clearly identified demo organization if no users exist yet."""
    existing_user = db.scalar(select(User).limit(1))
    if existing_user:
        return

    org = Organization(
        name="Acme Digital Studio (Demo)",
        mcp_token=DEMO_MCP_TOKEN,
    )
    db.add(org)
    db.flush()

    user = User(
        name="Alex Rivera",
        email=DEMO_EMAIL,
        password_hash=hash_password(DEMO_PASSWORD),
        organization_id=org.id,
    )
    db.add(user)

    member1 = TeamMember(
        organization_id=org.id,
        name="Maya Patel",
        email="maya@acmestudio.io",
        role="Onboarding Lead",
    )
    member2 = TeamMember(
        organization_id=org.id,
        name="Liam Chen",
        email="liam@acmestudio.io",
        role="Solutions Engineer",
    )
    db.add_all([member1, member2])
    db.flush()

    client1 = Client(
        organization_id=org.id,
        name="Elena Vance",
        email="elena@northstarlabs.io",
        company="Northstar Labs",
        phone="+1-415-555-0142",
        description="B2B fintech analytics startup launching their enterprise web platform.",
    )
    client2 = Client(
        organization_id=org.id,
        name="Marcus Reid",
        email="marcus@vervecommerce.com",
        company="Verve Commerce",
        phone="+1-212-555-0198",
        description="Direct-to-consumer retail brand migrating storefront and CRM workflows.",
    )
    db.add_all([client1, client2])
    db.flush()

    today = date.today()
    ws1 = Workspace(
        organization_id=org.id,
        client_id=client1.id,
        name="Northstar Labs — Platform Onboarding",
        description="End-to-end onboarding for brand assets, SSO setup, and kickoff deliverables.",
        start_date=today - timedelta(days=3),
        deadline=today + timedelta(days=11),
        status="Active",
        current_stage="Document Collection",
        client_welcome_message="Welcome to Acme Digital Studio! Use this portal to track milestones and upload your onboarding documents.",
        internal_notes="Internal: High-priority Q4 launch; confirm SOC2 questionnaire with Maya before Week 2.",
        is_published=True,
    )
    ws2 = Workspace(
        organization_id=org.id,
        client_id=client2.id,
        name="Verve Commerce — Storefront Migration",
        description="Catalog audit, domain DNS verification, and payment webhook setup.",
        start_date=today - timedelta(days=1),
        deadline=today + timedelta(days=14),
        status="Active",
        current_stage="Kickoff",
        client_welcome_message="Welcome Verve Commerce team! Here is your migration checklist and timeline.",
        internal_notes="Internal: Client prefers async Slack updates on Tuesdays.",
        is_published=False,
    )
    db.add_all([ws1, ws2])
    db.flush()

    tasks = [
        Task(
            organization_id=org.id,
            workspace_id=ws1.id,
            title="Schedule discovery kickoff call",
            description="Align on milestones, stakeholders, and weekly check-in cadence.",
            status="Completed",
            priority="High",
            deadline=today - timedelta(days=1),
            assigned_to=member1.id,
        ),
        Task(
            organization_id=org.id,
            workspace_id=ws1.id,
            title="Provision staging environment",
            description="Set up isolated staging workspace and invite technical leads.",
            status="In Progress",
            priority="High",
            deadline=today + timedelta(days=2),
            assigned_to=member2.id,
        ),
        Task(
            organization_id=org.id,
            workspace_id=ws1.id,
            title="Review brand guidelines & UI kit",
            description="Verify typography, color tokens, and logo assets for portal styling.",
            status="To Do",
            priority="Medium",
            deadline=today + timedelta(days=5),
            assigned_to=member1.id,
        ),
        Task(
            organization_id=org.id,
            workspace_id=ws2.id,
            title="Audit product catalog CSV export",
            description="Validate SKU mapping and variant attributes prior to import.",
            status="To Do",
            priority="High",
            deadline=today + timedelta(days=4),
            assigned_to=member2.id,
        ),
    ]
    db.add_all(tasks)

    docs = [
        DocumentRequest(
            organization_id=org.id,
            workspace_id=ws1.id,
            document_name="Certificate of Incorporation",
            description="PDF copy of company registration for vendor compliance.",
            status="Approved",
        ),
        DocumentRequest(
            organization_id=org.id,
            workspace_id=ws1.id,
            document_name="Brand Guidelines & Vector Logos",
            description="SVG/PNG logos, font licenses, and brand color palette.",
            status="Pending",
        ),
        DocumentRequest(
            organization_id=org.id,
            workspace_id=ws2.id,
            document_name="DNS Registrar Access Instructions",
            description="Delegated access or TXT verification record details.",
            status="Pending",
        ),
    ]
    db.add_all(docs)
    db.commit()
