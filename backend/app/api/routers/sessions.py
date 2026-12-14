from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_roles
from app.database.session import get_db
from app.models.fleet import Transaction
from app.models.operations import ChargingSession
from app.models.station import Charger
from app.models.user import User
from app.schemas.operations import ChargingSessionOut, SessionComplete, SessionCreateSimulated

router = APIRouter(prefix="/sessions", tags=["Charging Sessions"])


def _serialize_session(s: ChargingSession) -> ChargingSessionOut:
    return ChargingSessionOut(
        id=s.id,
        session_code=s.session_code,
        user_id=s.user_id,
        station_id=s.station_id,
        station_name=s.station.name if s.station else None,
        charger_id=s.charger_id,
        charger_code=s.charger.charger_code if s.charger else None,
        vehicle_id=s.vehicle_id,
        vehicle_name=s.vehicle.name if s.vehicle else None,
        fleet_id=s.fleet_id,
        reservation_id=s.reservation_id,
        start_time=s.start_time,
        end_time=s.end_time,
        energy_consumed_kwh=s.energy_consumed_kwh,
        duration_minutes=s.duration_minutes,
        avg_power_kw=s.avg_power_kw,
        total_cost=s.total_cost,
        status=s.status,
        is_simulated=s.is_simulated,
        created_at=s.created_at,
    )


@router.get("")
def list_sessions(
    search: Optional[str] = Query(default=None),
    station_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    sort_by: str = Query(default="newest"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    role = current_user.role.name if current_user.role else ""
    query = db.query(ChargingSession).options(
        joinedload(ChargingSession.station),
        joinedload(ChargingSession.charger),
        joinedload(ChargingSession.vehicle),
    )
    if role == "ev_user":
        query = query.filter(ChargingSession.user_id == current_user.id)
    elif role == "fleet_manager":
        query = query.filter((ChargingSession.user_id == current_user.id) | (ChargingSession.fleet_id.isnot(None)))

    if station_id is not None:
        query = query.filter(ChargingSession.station_id == station_id)
    if status_filter and status_filter != "all":
        query = query.filter(ChargingSession.status == status_filter)
    if start_date:
        try:
            sd = datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            query = query.filter(ChargingSession.start_time >= sd)
        except ValueError:
            pass
    if end_date:
        try:
            ed = datetime.strptime(end_date, "%Y-%m-%d").replace(tzinfo=timezone.utc) + timedelta(days=1)
            query = query.filter(ChargingSession.start_time < ed)
        except ValueError:
            pass

    items = query.all()
    if search:
        q = search.strip().lower()
        items = [
            s
            for s in items
            if q in s.session_code.lower()
            or (s.station and q in s.station.name.lower())
            or (s.vehicle and q in s.vehicle.name.lower())
            or (s.charger and q in s.charger.charger_code.lower())
        ]

    if sort_by == "energy_desc":
        items.sort(key=lambda s: s.energy_consumed_kwh, reverse=True)
    elif sort_by == "cost_desc":
        items.sort(key=lambda s: s.total_cost, reverse=True)
    elif sort_by == "oldest":
        items.sort(key=lambda s: s.start_time)
    else:
        items.sort(key=lambda s: s.start_time, reverse=True)

    total_energy = round(sum(s.energy_consumed_kwh for s in items), 2)
    total_cost = round(sum(s.total_cost for s in items), 2)
    total_minutes = round(sum(s.duration_minutes for s in items), 1)

    return {
        "summary": {
            "total_sessions": len(items),
            "total_energy_kwh": total_energy,
            "total_cost_inr": total_cost,
            "avg_energy_kwh": round(total_energy / len(items), 2) if items else 0.0,
            "total_duration_minutes": total_minutes,
            "is_simulated": True,
        },
        "sessions": [_serialize_session(s) for s in items],
    }


@router.post("/simulate", response_model=ChargingSessionOut, status_code=201)
def start_simulated_session(
    payload: SessionCreateSimulated,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["station_operator", "admin", "fleet_manager"])),
):
    charger = db.query(Charger).filter(
        Charger.id == payload.charger_id, Charger.station_id == payload.station_id
    ).first()
    if not charger:
        raise HTTPException(status_code=404, detail="Charger not found for station.")

    now = datetime.now(timezone.utc)
    avg_power = round(payload.energy_consumed_kwh / (payload.duration_minutes / 60.0), 2)
    total_cost = round(payload.energy_consumed_kwh * charger.price_per_kwh, 2)
    is_active = payload.status == "active"

    sess = ChargingSession(
        session_code=f"SES-SIM-{uuid.uuid4().hex[:6].upper()}",
        user_id=current_user.id,
        station_id=payload.station_id,
        charger_id=payload.charger_id,
        vehicle_id=payload.vehicle_id,
        fleet_id=payload.fleet_id,
        reservation_id=payload.reservation_id,
        start_time=now - timedelta(minutes=payload.duration_minutes if not is_active else 5),
        end_time=None if is_active else now,
        energy_consumed_kwh=payload.energy_consumed_kwh,
        duration_minutes=payload.duration_minutes,
        avg_power_kw=avg_power,
        total_cost=total_cost,
        status=payload.status,
        is_simulated=True,
    )
    if is_active:
        charger.status = "occupied"

    db.add(sess)
    db.commit()
    loaded = (
        db.query(ChargingSession)
        .options(
            joinedload(ChargingSession.station),
            joinedload(ChargingSession.charger),
            joinedload(ChargingSession.vehicle),
        )
        .filter(ChargingSession.id == sess.id)
        .first()
    )
    return _serialize_session(loaded)


@router.post("/{session_id}/complete", response_model=ChargingSessionOut)
def complete_simulated_session(
    session_id: int,
    payload: SessionComplete,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    sess = (
        db.query(ChargingSession)
        .options(
            joinedload(ChargingSession.station),
            joinedload(ChargingSession.charger),
            joinedload(ChargingSession.vehicle),
        )
        .filter(ChargingSession.id == session_id)
        .first()
    )
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found.")
    if sess.status != "active":
        raise HTTPException(status_code=400, detail="Only active sessions can be completed.")

    if payload.energy_consumed_kwh is not None:
        sess.energy_consumed_kwh = payload.energy_consumed_kwh
    if payload.duration_minutes is not None:
        sess.duration_minutes = payload.duration_minutes

    tariff = sess.charger.price_per_kwh if sess.charger else 16.0
    sess.avg_power_kw = round(sess.energy_consumed_kwh / max(0.05, sess.duration_minutes / 60.0), 2)
    sess.total_cost = round(sess.energy_consumed_kwh * tariff, 2)
    sess.end_time = datetime.now(timezone.utc)
    sess.status = "completed"

    if sess.charger and sess.charger.status == "occupied":
        sess.charger.status = "available"

    db.add(
        Transaction(
            reference_code=f"LEDGER-{uuid.uuid4().hex[:8].upper()}",
            user_id=sess.user_id,
            session_id=sess.id,
            amount=sess.total_cost,
            currency="INR",
            payment_status="demo_ledger_recorded",
            description=f"Simulated charging ledger entry for {sess.session_code}",
        )
    )
    db.commit()
    db.refresh(sess)
    return _serialize_session(sess)
