from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_roles
from app.database.session import get_db
from app.models.operations import Reservation
from app.models.user import User
from app.schemas.operations import ReservationCancel, ReservationCreate, ReservationOut
from app.services.reservation_service import create_reservation, serialize_reservation

router = APIRouter(prefix="/reservations", tags=["Reservations"])


@router.get("", response_model=List[ReservationOut])
def list_reservations(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    station_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    role = current_user.role.name if current_user.role else ""
    query = db.query(Reservation).options(
        joinedload(Reservation.user),
        joinedload(Reservation.station),
        joinedload(Reservation.charger),
        joinedload(Reservation.vehicle),
    )
    if role not in ("station_operator", "admin"):
        query = query.filter(Reservation.user_id == current_user.id)
    if status_filter and status_filter != "all":
        query = query.filter(Reservation.status == status_filter)
    if station_id is not None:
        query = query.filter(Reservation.station_id == station_id)

    items = query.order_by(Reservation.start_time.desc()).all()
    if search:
        q = search.strip().lower()
        items = [
            r
            for r in items
            if q in r.booking_code.lower()
            or (r.station and q in r.station.name.lower())
            or (r.user and q in r.user.full_name.lower())
            or (r.user and q in r.user.email.lower())
        ]
    return [serialize_reservation(r) for r in items]


@router.get("/slots")
def get_charger_booked_slots(
    charger_id: int = Query(...),
    date: str = Query(..., description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    try:
        day_start = datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Expected YYYY-MM-DD.")
    day_end = day_start + timedelta(days=1)

    booked = (
        db.query(Reservation)
        .filter(
            Reservation.charger_id == charger_id,
            Reservation.status.in_(["confirmed", "pending"]),
            Reservation.start_time < day_end,
            Reservation.end_time > day_start,
        )
        .order_by(Reservation.start_time.asc())
        .all()
    )
    return {
        "charger_id": charger_id,
        "date": date,
        "booked_windows": [
            {
                "booking_code": b.booking_code,
                "start_time": b.start_time.isoformat(),
                "end_time": b.end_time.isoformat(),
                "status": b.status,
            }
            for b in booked
        ],
    }


@router.post("", response_model=ReservationOut, status_code=201)
def create_new_reservation(
    payload: ReservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = create_reservation(db, current_user, payload)
    loaded = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.user),
            joinedload(Reservation.station),
            joinedload(Reservation.charger),
            joinedload(Reservation.vehicle),
        )
        .filter(Reservation.id == res.id)
        .first()
    )
    return serialize_reservation(loaded)


@router.post("/{reservation_id}/confirm", response_model=ReservationOut)
def confirm_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    res = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.user),
            joinedload(Reservation.station),
            joinedload(Reservation.charger),
            joinedload(Reservation.vehicle),
        )
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found.")
    if res.status != "pending":
        raise HTTPException(status_code=400, detail="Only pending reservations can be confirmed.")
    res.status = "confirmed"
    db.commit()
    db.refresh(res)
    return serialize_reservation(res)


@router.post("/{reservation_id}/cancel", response_model=ReservationOut)
def cancel_reservation(
    reservation_id: int,
    payload: ReservationCancel,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.user),
            joinedload(Reservation.station),
            joinedload(Reservation.charger),
            joinedload(Reservation.vehicle),
        )
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found.")
    role = current_user.role.name if current_user.role else ""
    if res.user_id != current_user.id and role not in ("station_operator", "admin"):
        raise HTTPException(status_code=403, detail="Not authorized to cancel this reservation.")
    if res.status in ("completed", "cancelled"):
        raise HTTPException(status_code=400, detail=f"Cannot cancel a {res.status} reservation.")

    res.status = "cancelled"
    res.cancellation_reason = payload.reason or "Cancelled"
    db.commit()
    db.refresh(res)
    return serialize_reservation(res)
