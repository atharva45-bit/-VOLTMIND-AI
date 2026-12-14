from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import TokenResponse, UserLogin, UserOut, UserRegister
from app.services.auth_service import authenticate_user, register_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    return register_user(db, payload)


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    return authenticate_user(db, payload)


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/demo-accounts")
def get_demo_accounts():
    """Return seeded demonstration account emails & roles (no secrets or hashes)."""
    return {
        "note": "Demo credentials for local & evaluation testing only.",
        "accounts": [
            {"role": "ev_user", "label": "EV Owner (Aarav)", "email": "aarav.ev@voltmind.ai"},
            {"role": "station_operator", "label": "Station Operator (Priya)", "email": "priya.operator@voltmind.ai"},
            {"role": "fleet_manager", "label": "Fleet Manager (Rohan)", "email": "rohan.fleet@voltmind.ai"},
            {"role": "admin", "label": "Administrator (Vikram)", "email": "admin@voltmind.ai"},
        ],
    }
