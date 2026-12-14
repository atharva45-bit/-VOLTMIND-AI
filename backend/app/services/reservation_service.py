"""Reservation workflow with server-side conflict prevention and transaction safety."""
from datetime import datetime, timezone
import uuid
from fastapi import HTTPException, status
from sqlalchemy import and_
from sqlalchemy.orm import Session, joinedload

from app.models.intelligence import Notification
from app.models.operations import Reservation
from app.models.station import Charger, ChargingStation
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.intelligence import NotificationOut
from app.schemas.operations import ReservationCreate


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def create_reservation(db: Session, user: User, payload: ReservationCreate) -> Reservation:
    start_t = _ensure_utc(payload.start_time)
    end_t = _ensure_utc(payload.end_time)

    if end_t <= start_t:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End time must be after start time.",
        )

    duration_hours = (end_t - start_t).total_seconds() / 3600.0
    if duration_hours < 0.25 or duration_hours > 12.0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reservation duration must be between 15 minutes and 12 hours.",
        )

    station = db.query(ChargingStation).filter(ChargingStation.id == payload.station_id).first()
    if not station or station.status != "active":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active charging station not found.",
        )

    # Lock charger row where supported (PostgreSQL FOR UPDATE; safely ignored on SQLite)
    charger_query = db.query(Charger).filter(
        Charger.id == payload.charger_id, Charger.station_id == payload.station_id
    )
    if db.bind and db.bind.dialect.name != "sqlite":
        charger_query = charger_query.with_for_update()
    charger = charger_query.first()

    if not charger:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected charger does not belong to this station.",
        )
    if charger.status in ("maintenance", "offline"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Charger {charger.charger_code} is currently under {charger.status}.",
        )

    if payload.vehicle_id is not None:
        vehicle = db.query(Vehicle).filter(
            Vehicle.id == payload.vehicle_id, Vehicle.user_id == user.id
        ).first()
        if not vehicle:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected vehicle not found in your garage.",
            )

    # Check overlapping confirmed or pending reservations on the same charger
    conflict = (
        db.query(Reservation)
        .filter(
            Reservation.charger_id == charger.id,
            Reservation.status.in_(["confirmed", "pending"]),
            and_(Reservation.start_time < end_t, Reservation.end_time > start_t),
        )
        .first()
    )
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Time slot conflicts with existing reservation {conflict.booking_code} "
                f"on charger {charger.charger_code}."
            ),
        )

    est_energy = payload.estimated_energy_kwh or round(min(60.0, charger.max_power_kw * duration_hours * 0.75), 2)
    est_cost = round(est_energy * charger.price_per_kwh, 2)
    booking_code = f"RES-VM-{uuid.uuid4().hex[:6].upper()}"

    reservation = Reservation(
        booking_code=booking_code,
        user_id=user.id,
        station_id=station.id,
        charger_id=charger.id,
        vehicle_id=payload.vehicle_id,
        start_time=start_t,
        end_time=end_t,
        estimated_cost=est_cost,
        status="confirmed",
    )
    db.add(reservation)
    db.add(
        Notification(
            user_id=user.id,
            title="Reservation Confirmed",
            message=f"Booking {booking_code} at {station.name} ({charger.charger_code}) confirmed.",
            category="reservation",
            is_read=False,
        )
    )
    db.commit()
    db.refresh(reservation)
    return reservation


def serialize_reservation(res: Reservation) -> dict:
    return {
        "id": res.id,
        "booking_code": res.booking_code,
        "user_id": res.user_id,
        "user_name": res.user.full_name if res.user else None,
        "user_email": res.user.email if res.user else None,
        "station_id": res.station_id,
        "station_name": res.station.name if res.station else None,
        "charger_id": res.charger_id,
        "charger_code": res.charger.charger_code if res.charger else None,
        "connector_type": res.charger.connector_type if res.charger else None,
        "vehicle_id": res.vehicle_id,
        "vehicle_name": res.vehicle.name if res.vehicle else None,
        "start_time": res.start_time,
        "end_time": res.end_time,
        "estimated_cost": res.estimated_cost,
        "status": res.status,
        "cancellation_reason": res.cancellation_reason,
        "created_at": res.created_at,
    }
