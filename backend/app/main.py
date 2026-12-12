from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.routing import Mount, Route
from starlette.types import ASGIApp, Receive, Scope, Send

from app.api.router import api_router
from app.config import get_settings
from app.database.base import Base
from app.database.seed import seed_demo_data
from app.database.session import SessionLocal, engine
from app.mcp.auth_middleware import MCPAuthASGIMiddleware
from app.mcp.server import create_mcp_asgi_app, mcp_server
from app.utils.errors import ClientFlowError

logger = logging.getLogger(__name__)
settings = get_settings()


class _MutableMCPProxy:
    """ASGI proxy allowing fresh StreamableHTTP session managers across lifespan restarts."""

    def __init__(self, target: ASGIApp):
        self.target = target

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        await self.target(scope, receive, send)


_mcp_proxy = _MutableMCPProxy(create_mcp_asgi_app())
_authed_mcp_app = MCPAuthASGIMiddleware(_mcp_proxy)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure database schema exists (idempotent alongside Alembic migrations)
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO_DATA:
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()

    # Create a fresh Streamable HTTP app/session manager for this lifespan
    _mcp_proxy.target = create_mcp_asgi_app()
    async with mcp_server.session_manager.run():
        yield


app = FastAPI(
    title="ClientFlow API & MCP Server",
    description="Client Onboarding & Workflow Management SaaS with Remote MCP Server (Zero Internal AI).",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ClientFlowError)
async def clientflow_error_handler(_request: Request, exc: ClientFlowError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "clientflow-backend",
        "mcp_endpoint": "/mcp",
        "environment": settings.ENVIRONMENT,
    }


app.include_router(api_router)

# Mount authenticated Streamable HTTP MCP endpoint at /mcp (plus /mcp/t/{token}) without 307 redirects
app.router.routes.append(Route("/mcp", endpoint=_authed_mcp_app, methods=["GET", "POST", "DELETE", "OPTIONS"]))
app.router.routes.append(Route("/mcp/", endpoint=_authed_mcp_app, methods=["GET", "POST", "DELETE", "OPTIONS"]))
app.router.routes.append(Mount("/mcp/t", app=_authed_mcp_app))
