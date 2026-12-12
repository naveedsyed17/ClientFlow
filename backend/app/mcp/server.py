from datetime import date, datetime
import logging
from typing import Any

from mcp.server import MCPServer
from mcp.server.transport_security import TransportSecuritySettings

from app.database.session import SessionLocal
from app.mcp.context import get_mcp_organization_id
from app.services import (
    client_service,
    document_service,
    task_service,
    team_service,
    workspace_service,
)
from app.utils.errors import ClientFlowError

logger = logging.getLogger(__name__)

mcp_server = MCPServer(
    name="ClientFlow",
    title="ClientFlow Client Onboarding MCP Server",
    description=(
        "Manage clients, onboarding workspaces, tasks, team assignments, "
        "document requests, and published client portals in ClientFlow."
    ),
    instructions=(
        "Use ClientFlow tools to turn natural-language onboarding requests into "
        "structured clients, workspaces, tasks, document requests, and published client portals. "
        "Always check existing clients with list_clients if you need a client_id, "
        "and use ISO YYYY-MM-DD format for dates."
    ),
    version="1.0.0",
)


def _json_safe(value: Any) -> Any:
    """Recursively convert date/datetime objects to ISO strings for MCP output."""
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, list):
        return [_json_safe(item) for item in value]
    if isinstance(value, dict):
        return {k: _json_safe(v) for k, v in value.items()}
    return value


def _run_with_db(fn):
    """Execute a synchronous service call safely with a dedicated DB session."""
    org_id = get_mcp_organization_id()
    db = SessionLocal()
    try:
        result = fn(db, org_id)
        return _json_safe(result)
    except ClientFlowError as exc:
        raise ValueError(exc.message) from exc
    except Exception as exc:
        logger.exception("Unhandled error inside ClientFlow MCP tool")
        raise RuntimeError("Database or server error while executing ClientFlow tool.") from exc
    finally:
        db.close()


@mcp_server.tool(
    name="create_client",
    description="Creates a new client in the authenticated organization.",
)
def create_client(
    name: str,
    email: str,
    company: str,
    phone: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    """Create a new client record in ClientFlow."""
    return _run_with_db(
        lambda db, org_id: {
            "success": True,
            "client": client_service.create_client(
                db,
                org_id,
                name=name,
                email=email,
                company=company,
                phone=phone,
                description=description,
            ),
        }
    )


@mcp_server.tool(
    name="list_clients",
    description="Returns the organization's existing clients.",
)
def list_clients(search: str | None = None) -> dict[str, Any]:
    """List all clients belonging to the authenticated organization."""
    return _run_with_db(
        lambda db, org_id: {
            "clients": client_service.list_clients(db, org_id, search=search),
        }
    )


@mcp_server.tool(
    name="create_workspace",
    description="Creates an onboarding workspace for an existing client.",
)
def create_workspace(
    client_id: str,
    workspace_name: str,
    description: str | None = None,
    start_date: str | None = None,
    deadline: str | None = None,
) -> dict[str, Any]:
    """Create a new onboarding workspace for a client (dates in YYYY-MM-DD format)."""
    return _run_with_db(
        lambda db, org_id: {
            "success": True,
            "workspace": workspace_service.create_workspace(
                db,
                org_id,
                client_id=client_id,
                name=workspace_name,
                description=description,
                start_date=start_date,
                deadline=deadline,
            ),
        }
    )


@mcp_server.tool(
    name="add_task",
    description="Adds a task to an existing workspace.",
)
def add_task(
    workspace_id: str,
    task_name: str,
    description: str | None = None,
    priority: str = "Medium",
    deadline: str | None = None,
    assigned_to: str | None = None,
) -> dict[str, Any]:
    """Add an onboarding task to a workspace. Priority: Low, Medium, or High. Deadline: YYYY-MM-DD."""
    return _run_with_db(
        lambda db, org_id: {
            "success": True,
            "task": task_service.create_task(
                db,
                org_id,
                workspace_id=workspace_id,
                title=task_name,
                description=description,
                priority=priority,
                deadline=deadline,
                assigned_to=assigned_to,
            ),
        }
    )


@mcp_server.tool(
    name="update_task",
    description="Updates an existing task.",
)
def update_task(
    task_id: str,
    task_name: str | None = None,
    description: str | None = None,
    status: str | None = None,
    priority: str | None = None,
    deadline: str | None = None,
) -> dict[str, Any]:
    """Update task title, description, status (To Do, In Progress, Completed), priority (Low, Medium, High), or deadline (YYYY-MM-DD)."""
    return _run_with_db(
        lambda db, org_id: {
            "success": True,
            "task": task_service.update_task(
                db,
                org_id,
                task_id,
                title=task_name,
                description=description,
                status=status,
                priority=priority,
                deadline=deadline,
            ),
        }
    )


@mcp_server.tool(
    name="list_tasks",
    description="Lists tasks associated with a workspace.",
)
def list_tasks(workspace_id: str) -> dict[str, Any]:
    """List all tasks belonging to a specific workspace."""
    return _run_with_db(
        lambda db, org_id: {
            "workspace_id": workspace_id,
            "tasks": task_service.list_tasks(db, org_id, workspace_id=workspace_id),
        }
    )


@mcp_server.tool(
    name="add_document_request",
    description="Adds a document requirement to a client workspace.",
)
def add_document_request(
    workspace_id: str,
    document_name: str,
    description: str | None = None,
) -> dict[str, Any]:
    """Add a document request item to a client onboarding workspace."""
    def _op(db, org_id):
        doc = document_service.create_document_request(
            db,
            org_id,
            workspace_id=workspace_id,
            document_name=document_name,
            description=description,
        )
        return {
            "success": True,
            "document_request": {
                "id": doc.id,
                "workspace_id": doc.workspace_id,
                "document_name": doc.document_name,
                "description": doc.description,
                "status": doc.status,
                "created_at": doc.created_at,
            },
        }

    return _run_with_db(_op)


@mcp_server.tool(
    name="update_workspace",
    description="Updates workspace details.",
)
def update_workspace(
    workspace_id: str,
    workspace_name: str | None = None,
    description: str | None = None,
    deadline: str | None = None,
    status: str | None = None,
) -> dict[str, Any]:
    """Update workspace name, description, deadline (YYYY-MM-DD), or status (Draft, Active, On Hold, Completed)."""
    return _run_with_db(
        lambda db, org_id: {
            "success": True,
            "workspace": workspace_service.update_workspace(
                db,
                org_id,
                workspace_id,
                name=workspace_name,
                description=description,
                deadline=deadline,
                status=status,
            ),
        }
    )


@mcp_server.tool(
    name="publish_workspace",
    description="Publishes a workspace and returns its client-facing URL.",
)
def publish_workspace(workspace_id: str) -> dict[str, Any]:
    """Publish a workspace so the client can access their onboarding portal URL."""
    def _op(db, org_id):
        ws = workspace_service.set_workspace_publish_state(
            db, org_id, workspace_id, is_published=True
        )
        return {
            "success": True,
            "workspace_id": ws["id"],
            "workspace_name": ws["name"],
            "is_published": ws["is_published"],
            "portal_url": ws["portal_url"],
            "public_token": ws["public_token"],
        }

    return _run_with_db(_op)


@mcp_server.tool(
    name="get_workspace",
    description="Returns complete workspace details, tasks and progress.",
)
def get_workspace(workspace_id: str) -> dict[str, Any]:
    """Get full details for a workspace including client info, tasks, document requests, and progress percentage."""
    return _run_with_db(
        lambda db, org_id: {
            "workspace": workspace_service.get_workspace_detail(db, org_id, workspace_id),
        }
    )


@mcp_server.tool(
    name="list_workspaces",
    description="Returns all onboarding workspaces in the authenticated organization.",
)
def list_workspaces(client_id: str | None = None) -> dict[str, Any]:
    """List onboarding workspaces, optionally filtered by client_id."""
    return _run_with_db(
        lambda db, org_id: {
            "workspaces": workspace_service.list_workspaces(db, org_id, client_id=client_id),
        }
    )


@mcp_server.tool(
    name="list_team_members",
    description="Returns team members in the authenticated organization for task assignment.",
)
def list_team_members() -> dict[str, Any]:
    """List team members in the organization."""
    return _run_with_db(
        lambda db, org_id: {
            "team_members": team_service.list_team_members(db, org_id),
        }
    )


def create_mcp_asgi_app():
    """Build the Streamable HTTP Starlette app for mounting into FastAPI."""
    return mcp_server.streamable_http_app(
        streamable_http_path="/mcp",
        stateless_http=True,
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
    )
