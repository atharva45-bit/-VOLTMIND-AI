from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.vehicle import VehicleCreate, VehicleOut, VehicleUpdate
from app.services.geo_service import calculate_range_metrics

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])


def _serialize_vehicle(v: Vehicle) -> VehicleOut:
    metrics = calculate_range_metrics(
        v.battery_capacity_kwh, v.battery_percentage, v.energy_consumption_kwh_per_100km
    )
    return VehicleOut(
        id=v.id,
        user_id=v.user_id,
        name=v.name,
        manufacturer=v.manufacturer,
        model=v.model,
        battery_capacity_kwh=v.battery_capacity_kwh,
        battery_percentage=v.battery_percentage,
        energy_consumption_kwh_per_100km=v.energy_consumption_kwh_per_100km,
        connector_type=v.connector_type,
        max_charging_speed_kw=v.max_charging_speed_kw,
        registration_number=v.registration_number,
        is_active_vehicle=v.is_active_vehicle,
        estimated_range_km=metrics["estimated_range_km"],
        available_energy_kwh=metrics["available_energy_kwh"],
        is_simulated_battery=True,
        created_at=v.created_at,
    )


@router.get("", response_model=List[VehicleOut])
def list_vehicles(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    role = current_user.role.name if current_user.role else ""
    query = db.query(Vehicle)
    if role not in ("admin", "fleet_manager"):
        query = query.filter(Vehicle.user_id == current_user.id)
    elif role == "fleet_manager":
        # Fleet manager sees their own + fleet-assigned vehicles
        query = query.filter(Vehicle.user_id == current_user.id)
    vehicles = query.order_by(Vehicle.is_active_vehicle.desc(), Vehicle.id.asc()).all()
    return [_serialize_vehicle(v) for v in vehicles]


@router.post("", response_model=VehicleOut, status_code=201)
def create_vehicle(
    payload: VehicleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing_count = db.query(Vehicle).filter(Vehicle.user_id == current_user.id).count()
    should_be_active = payload.is_active_vehicle or existing_count == 0
    if should_be_active:
        db.query(Vehicle).filter(Vehicle.user_id == current_user.id).update({"is_active_vehicle": False})

    vehicle = Vehicle(
        user_id=current_user.id,
        name=payload.name.strip(),
        manufacturer=payload.manufacturer.strip(),
        model=payload.model.strip(),
        battery_capacity_kwh=payload.battery_capacity_kwh,
        battery_percentage=payload.battery_percentage,
        energy_consumption_kwh_per_100km=payload.energy_consumption_kwh_per_100km,
        connector_type=payload.connector_type.strip(),
        max_charging_speed_kw=payload.max_charging_speed_kw,
        registration_number=payload.registration_number.strip().upper(),
        is_active_vehicle=should_be_active,
    )
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return _serialize_vehicle(vehicle)


@router.put("/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(
    vehicle_id: int,
    payload: VehicleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")
    if vehicle.user_id != current_user.id and current_user.role.name != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this vehicle.")

    update_data = payload.model_dump(exclude_unset=True)
    if update_data.get("is_active_vehicle"):
        db.query(Vehicle).filter(Vehicle.user_id == vehicle.user_id).update({"is_active_vehicle": False})

    for field, value in update_data.items():
        if field == "registration_number" and value:
            value = value.strip().upper()
        setattr(vehicle, field, value)

    db.commit()
    db.refresh(vehicle)
    return _serialize_vehicle(vehicle)


@router.post("/{vehicle_id}/activate", response_model=VehicleOut)
def set_active_vehicle(
    vehicle_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id, Vehicle.user_id == current_user.id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")
    db.query(Vehicle).filter(Vehicle.user_id == current_user.id).update({"is_active_vehicle": False})
    vehicle.is_active_vehicle = True
    db.commit()
    db.refresh(vehicle)
    return _serialize_vehicle(vehicle)


@router.delete("/{vehicle_id}", status_code=204)
def delete_vehicle(
    vehicle_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")
    if vehicle.user_id != current_user.id and current_user.role.name != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this vehicle.")
    was_active = vehicle.is_active_vehicle
    owner_id = vehicle.user_id
    db.delete(vehicle)
    db.flush()
    if was_active:
        next_v = db.query(Vehicle).filter(Vehicle.user_id == owner_id).first()
        if next_v:
            next_v.is_active_vehicle = True
    db.commit()
    return None
