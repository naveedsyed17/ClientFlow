from contextvars import ContextVar

from app.utils.errors import UnauthorizedError

current_org_id_var: ContextVar[str | None] = ContextVar("current_org_id", default=None)
current_org_name_var: ContextVar[str | None] = ContextVar("current_org_name", default=None)


def get_mcp_organization_id() -> str:
    """Return the authenticated organization ID for the active MCP request."""
    org_id = current_org_id_var.get()
    if not org_id:
        raise UnauthorizedError("Unauthorized: missing organization context for MCP request.")
    return org_id
