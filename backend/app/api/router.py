from fastapi import APIRouter

from app.api import (
    auth,
    clients,
    dashboard,
    documents,
    portal,
    settings,
    tasks,
    team,
    workspaces,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(clients.router)
api_router.include_router(workspaces.router)
api_router.include_router(tasks.router)
api_router.include_router(documents.router)
api_router.include_router(team.router)
api_router.include_router(settings.router)
api_router.include_router(portal.router)
