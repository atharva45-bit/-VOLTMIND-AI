from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import Role, User
from app.schemas.auth import TokenResponse, UserLogin, UserRegister

PUBLIC_REGISTRATION_ROLES = {"ev_user", "station_operator", "fleet_manager"}


def register_user(db: Session, payload: UserRegister) -> TokenResponse:
    existing = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    requested_role = payload.role_name.strip().lower()
    if requested_role not in PUBLIC_REGISTRATION_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Public registration supports ev_user, station_operator, or fleet_manager.",
        )

    role = db.query(Role).filter(Role.name == requested_role).first()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="System roles are not initialized.",
        )

    user = User(
        email=payload.email.lower().strip(),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    user = db.query(User).options(joinedload(User.role)).filter(User.id == user.id).first()

    token = create_access_token(subject=user.id, role=user.role.name, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=user)


def authenticate_user(db: Session, payload: UserLogin) -> TokenResponse:
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == payload.email.lower().strip())
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is deactivated.",
        )

    token = create_access_token(subject=user.id, role=user.role.name, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=user)
