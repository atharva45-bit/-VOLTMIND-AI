from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_roles
from app.database.session import get_db
from app.models.fleet import Fleet, FleetVehicle
from app.models.operations import ChargingSession
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.fleet import FleetCreate, FleetOut, FleetUpdate, FleetVehicleAssign, FleetVehicleOut
from app.services.geo_service import calculate_range_metrics

router = APIRouter(prefix="/fleets", tags=["Fleet Management"])


def _serialize_fleet(db: Session, fl: Fleet) -> FleetOut:
    fleet_sessions = db.query(ChargingSession).filter(ChargingSession.fleet_id == fl.id).all()
    total_energy = round(sum(s.energy_consumed_kwh for s in fleet_sessions), 2)
    total_expense = round(sum(s.total_cost for s in fleet_sessions), 2)

    fv_list: List[FleetVehicleOut] = []
    needing_charge = 0
    utils = []
    for fv in fl.fleet_vehicles:
        v = fv.vehicle
        if not v:
            continue
        metrics = calculate_range_metrics(
            v.battery_capacity_kwh, v.battery_percentage, v.energy_consumption_kwh_per_100km
        )
        low_soc = v.battery_percentage <= 30.0
        if low_soc:
            needing_charge += 1
        utils.append(fv.utilization_pct)
        fv_list.append(
            FleetVehicleOut(
                id=fv.id,
                fleet_id=fv.fleet_id,
                vehicle_id=v.id,
                vehicle_name=v.name,
                registration_number=v.registration_number,
                battery_percentage=v.battery_percentage,
                estimated_range_km=metrics["estimated_range_km"],
                connector_type=v.connector_type,
                driver_name=fv.driver_name,
                assigned_route=fv.assigned_route,
                operational_status=fv.operational_status,
                utilization_pct=fv.utilization_pct,
                needs_charging=low_soc,
            )
        )

    avg_util = round(sum(utils) / len(utils), 1) if utils else 0.0
    return FleetOut(
        id=fl.id,
        name=fl.name,
        manager_id=fl.manager_id,
        manager_name=fl.manager.full_name if fl.manager else None,
        description=fl.description,
        region=fl.region,
        status=fl.status,
        vehicle_count=len(fv_list),
        total_energy_kwh=total_energy,
        total_charging_expense=total_expense,
        avg_utilization_pct=avg_util,
        vehicles_needing_charge=needing_charge,
        vehicles=fv_list,
        created_at=fl.created_at,
    )


@router.get("", response_model=List[FleetOut])
def list_fleets(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["fleet_manager", "station_operator", "admin"])),
):
    fleets = (
        db.query(Fleet)
        .options(joinedload(Fleet.manager), joinedload(Fleet.fleet_vehicles).joinedload(FleetVehicle.vehicle))
        .order_by(Fleet.id.asc())
        .all()
    )
    return [_serialize_fleet(db, fl) for fl in fleets]


@router.post("", response_model=FleetOut, status_code=201)
def create_fleet(
    payload: FleetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["fleet_manager", "admin"])),
):
    fl = Fleet(
        name=payload.name.strip(),
        manager_id=current_user.id,
        description=payload.description.strip() if payload.description else None,
        region=payload.region.strip(),
        status=payload.status,
    )
    db.add(fl)
    db.commit()
    fl = (
        db.query(Fleet)
        .options(joinedload(Fleet.manager), joinedload(Fleet.fleet_vehicles).joinedload(FleetVehicle.vehicle))
        .filter(Fleet.id == fl.id)
        .first()
    )
    return _serialize_fleet(db, fl)


@router.put("/{fleet_id}", response_model=FleetOut)
def update_fleet(
    fleet_id: int,
    payload: FleetUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["fleet_manager", "admin"])),
):
    fl = db.query(Fleet).filter(Fleet.id == fleet_id).first()
    if not fl:
        raise HTTPException(status_code=404, detail="Fleet not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(fl, k, v)
    db.commit()
    fl = (
        db.query(Fleet)
        .options(joinedload(Fleet.manager), joinedload(Fleet.fleet_vehicles).joinedload(FleetVehicle.vehicle))
        .filter(Fleet.id == fleet_id)
        .first()
    )
    return _serialize_fleet(db, fl)


@router.delete("/{fleet_id}", status_code=204)
def delete_fleet(
    fleet_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["fleet_manager", "admin"])),
):
    fl = db.query(Fleet).filter(Fleet.id == fleet_id).first()
    if not fl:
        raise HTTPException(status_code=404, detail="Fleet not found.")
    db.delete(fl)
    db.commit()
    return None


@router.post("/{fleet_id}/vehicles", response_model=FleetOut, status_code=201)
def assign_vehicle_to_fleet(
    fleet_id: int,
    payload: FleetVehicleAssign,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["fleet_manager", "admin"])),
):
    fl = db.query(Fleet).filter(Fleet.id == fleet_id).first()
    if not fl:
        raise HTTPException(status_code=404, detail="Fleet not found.")
    vehicle = db.query(Vehicle).filter(Vehicle.id == payload.vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found.")
    existing = db.query(FleetVehicle).filter(
        FleetVehicle.fleet_id == fleet_id, FleetVehicle.vehicle_id == payload.vehicle_id
    ).first()
    if existing:
        existing.driver_name = payload.driver_name
        existing.assigned_route = payload.assigned_route
        existing.operational_status = payload.operational_status
        existing.utilization_pct = payload.utilization_pct
    else:
        db.add(
            FleetVehicle(
                fleet_id=fleet_id,
                vehicle_id=payload.vehicle_id,
                driver_name=payload.driver_name,
                assigned_route=payload.assigned_route,
                operational_status=payload.operational_status,
                utilization_pct=payload.utilization_pct,
            )
        )
    db.commit()
    fl = (
        db.query(Fleet)
        .options(joinedload(Fleet.manager), joinedload(Fleet.fleet_vehicles).joinedload(FleetVehicle.vehicle))
        .filter(Fleet.id == fleet_id)
        .first()
    )
    return _serialize_fleet(db, fl)


@router.delete("/{fleet_id}/vehicles/{assignment_id}", status_code=204)
def remove_vehicle_from_fleet(
    fleet_id: int,
    assignment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["fleet_manager", "admin"])),
):
    fv = db.query(FleetVehicle).filter(
        FleetVehicle.id == assignment_id, FleetVehicle.fleet_id == fleet_id
    ).first()
    if not fv:
        raise HTTPException(status_code=404, detail="Fleet vehicle assignment not found.")
    db.delete(fv)
    db.commit()
    return None
