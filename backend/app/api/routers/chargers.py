from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.database.session import get_db
from app.models.station import Charger, ChargingStation
from app.models.user import User
from app.schemas.station import ChargerCreate, ChargerOut, ChargerUpdate

router = APIRouter(prefix="/chargers", tags=["Chargers"])


@router.get("", response_model=List[ChargerOut])
def list_chargers(
    station_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(Charger)
    if station_id is not None:
        query = query.filter(Charger.station_id == station_id)
    if status_filter and status_filter != "all":
        query = query.filter(Charger.status == status_filter)
    return query.order_by(Charger.station_id.asc(), Charger.id.asc()).all()


@router.post("/station/{station_id}", response_model=ChargerOut, status_code=201)
def create_charger(
    station_id: int,
    payload: ChargerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    station = db.query(ChargingStation).filter(ChargingStation.id == station_id).first()
    if not station:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charging station not found.")
    charger = Charger(
        station_id=station_id,
        charger_code=payload.charger_code.strip().upper(),
        connector_type=payload.connector_type.strip(),
        max_power_kw=payload.max_power_kw,
        price_per_kwh=payload.price_per_kwh,
        status=payload.status,
    )
    db.add(charger)
    db.commit()
    db.refresh(charger)
    return charger


@router.put("/{charger_id}", response_model=ChargerOut)
def update_charger(
    charger_id: int,
    payload: ChargerUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    charger = db.query(Charger).filter(Charger.id == charger_id).first()
    if not charger:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charger not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(charger, field, value)
    db.commit()
    db.refresh(charger)
    return charger


@router.delete("/{charger_id}", status_code=204)
def delete_charger(
    charger_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    charger = db.query(Charger).filter(Charger.id == charger_id).first()
    if not charger:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charger not found.")
    db.delete(charger)
    db.commit()
    return None
