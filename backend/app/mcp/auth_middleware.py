from urllib.parse import parse_qs
import jwt
from sqlalchemy import select
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.auth.security import decode_access_token
from app.database.session import SessionLocal
from app.mcp.context import current_org_id_var, current_org_name_var
from app.models.models import Organization


class MCPAuthASGIMiddleware:
    """ASGI wrapper that authenticates remote MCP requests and binds organization context.

    Supports:
    - Authorization: Bearer <org_mcp_token_or_jwt>
    - X-API-Key: <org_mcp_token>
    - Query param ?token=<org_mcp_token>
    - Tokenized path /mcp/t/<org_mcp_token> (rewritten to /mcp)
    """

    def __init__(self, app: ASGIApp):
        self.app = app

    def _extract_token_and_rewrite_path(self, scope: Scope) -> tuple[str | None, Scope]:
        path: str = scope.get("path", "")

        # Handle /mcp/t/<token> (or /mcp/t/<token>/)
        if path.startswith("/mcp/t/"):
            remainder = path[len("/mcp/t/"):].strip("/")
            token_part = remainder.split("/", 1)[0] if remainder else ""
            if token_part:
                new_scope = dict(scope)
                new_scope["path"] = "/mcp"
                new_scope["raw_path"] = b"/mcp"
                return token_part, new_scope

        # Normalize trailing slash /mcp/ -> /mcp to avoid 307 redirects on POST
        if path == "/mcp/":
            new_scope = dict(scope)
            new_scope["path"] = "/mcp"
            new_scope["raw_path"] = b"/mcp"
            scope = new_scope

        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        auth_header = headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            return auth_header[7:].strip(), scope

        api_key = headers.get("x-api-key", "").strip()
        if api_key:
            return api_key, scope

        query_bytes = scope.get("query_string", b"")
        if query_bytes:
            qs = parse_qs(query_bytes.decode("utf-8", errors="ignore"))
            token_vals = qs.get("token") or qs.get("api_key")
            if token_vals and token_vals[0].strip():
                return token_vals[0].strip(), scope

        return None, scope

    def _resolve_organization(self, token: str) -> tuple[str, str] | None:
        db = SessionLocal()
        try:
            org = db.scalar(select(Organization).where(Organization.mcp_token == token))
            if org:
                return org.id, org.name

            # Fallback: allow valid user JWTs as well
            try:
                payload = decode_access_token(token)
                org_id = payload.get("org_id")
                if org_id:
                    org = db.scalar(select(Organization).where(Organization.id == org_id))
                    if org:
                        return org.id, org.name
            except jwt.PyJWTError:
                return None
            return None
        finally:
            db.close()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        token, rewritten_scope = self._extract_token_and_rewrite_path(scope)
        if not token:
            response = JSONResponse(
                {
                    "error": "unauthorized",
                    "message": (
                        "Authentication required for ClientFlow MCP. Provide 'Authorization: Bearer <MCP_TOKEN>', "
                        "'X-API-Key: <MCP_TOKEN>', or connect via '/mcp/t/<MCP_TOKEN>'."
                    ),
                },
                status_code=401,
                headers={"WWW-Authenticate": "Bearer"},
            )
            await response(scope, receive, send)
            return

        resolved = self._resolve_organization(token)
        if not resolved:
            response = JSONResponse(
                {
                    "error": "invalid_token",
                    "message": "Invalid or revoked ClientFlow MCP token.",
                },
                status_code=401,
                headers={"WWW-Authenticate": "Bearer"},
            )
            await response(scope, receive, send)
            return

        org_id, org_name = resolved
        org_token = current_org_id_var.set(org_id)
        name_token = current_org_name_var.set(org_name)
        try:
            await self.app(rewritten_scope, receive, send)
        finally:
            current_org_id_var.reset(org_token)
            current_org_name_var.reset(name_token)
