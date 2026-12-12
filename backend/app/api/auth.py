from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    user, token = auth_service.register_user(
        db,
        name=payload.name,
        email=payload.email,
        password=payload.password,
        organization_name=payload.organization_name,
    )
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user, token = auth_service.authenticate_user(
        db,
        email=payload.email,
        password=payload.password,
    )
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.scalar(
        select(User).options(joinedload(User.organization)).where(User.id == current_user.id)
    )
    return UserResponse.model_validate(user)
