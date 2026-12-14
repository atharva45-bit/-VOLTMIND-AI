from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.config import settings
from app.database.session import get_db
from app.ml.anomaly_detection import run_anomaly_detection
from app.ml.demand_forecasting import train_and_forecast_demand
from app.ml.intelligence_overview import get_ai_intelligence_overview
from app.ml.predictive_maintenance import evaluate_predictive_maintenance
from app.models.intelligence import AnomalyRecord
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.intelligence import (
    AnomalyDetectionRequest,
    BatteryRangeRequest,
    DemandForecastRequest,
    RecommendationRequest,
    RoutePlanRequest,
)
from app.services.geo_service import calculate_range_metrics, plan_ev_route
from app.services.recommendation_service import recommend_stations

router = APIRouter(tags=["AI & Intelligence"])


@router.get("/recommendations/weights")
def get_default_recommendation_weights():
    return {
        "availability": settings.REC_WEIGHT_AVAILABILITY,
        "distance": settings.REC_WEIGHT_DISTANCE,
        "price": settings.REC_WEIGHT_PRICE,
        "speed": settings.REC_WEIGHT_SPEED,
        "compatibility": settings.REC_WEIGHT_COMPATIBILITY,
    }


@router.post("/recommendations")
def get_station_recommendations(payload: RecommendationRequest, db: Session = Depends(get_db)):
    return recommend_stations(db, payload)


@router.post("/route-planning")
def plan_route(payload: RoutePlanRequest, db: Session = Depends(get_db)):
    vehicle = db.query(Vehicle).filter(Vehicle.id == payload.vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Selected vehicle not found.")
    return plan_ev_route(
        db=db,
        origin_name=payload.origin_name,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        destination_name=payload.destination_name,
        destination_lat=payload.destination_lat,
        destination_lng=payload.destination_lng,
        vehicle=vehicle,
        current_battery_pct=payload.current_battery_pct,
        min_arrival_battery_pct=payload.min_arrival_battery_pct,
    )


@router.post("/ai/battery-range")
def estimate_battery_range(payload: BatteryRangeRequest, db: Session = Depends(get_db)):
    if payload.vehicle_id is not None:
        v = db.query(Vehicle).filter(Vehicle.id == payload.vehicle_id).first()
        if not v:
            raise HTTPException(status_code=404, detail="Vehicle not found.")
        cap = payload.battery_capacity_kwh or v.battery_capacity_kwh
        soc = payload.battery_percentage if payload.battery_percentage is not None else v.battery_percentage
        cons = payload.energy_consumption_kwh_per_100km or v.energy_consumption_kwh_per_100km
        vehicle_label = f"{v.name} ({v.manufacturer} {v.model})"
    else:
        cap = payload.battery_capacity_kwh or 40.5
        soc = payload.battery_percentage if payload.battery_percentage is not None else 75.0
        cons = payload.energy_consumption_kwh_per_100km or 14.5
        vehicle_label = "Custom EV Profile"

    metrics = calculate_range_metrics(cap, soc, cons)
    trip_energy = round((payload.trip_distance_km / 100.0) * cons, 2)
    post_trip_energy = round(metrics["available_energy_kwh"] - trip_energy, 2)
    post_trip_pct = round((post_trip_energy / cap) * 100.0, 1)
    feasible = post_trip_pct >= 15.0

    return {
        "vehicle_label": vehicle_label,
        "battery_capacity_kwh": cap,
        "battery_percentage": soc,
        "energy_consumption_kwh_per_100km": cons,
        "available_energy_kwh": metrics["available_energy_kwh"],
        "estimated_range_km": metrics["estimated_range_km"],
        "trip_distance_km": payload.trip_distance_km,
        "trip_energy_required_kwh": trip_energy,
        "estimated_arrival_battery_pct": post_trip_pct,
        "journey_feasible_without_stop": feasible,
        "formula": "(Available Battery Energy kWh / Consumption kWh per 100km) * 100",
        "is_simulated_battery": True,
    }


@router.get("/ai/forecast")
def get_demand_forecast(
    station_id: Optional[int] = Query(default=None),
    horizon_hours: int = Query(default=24, ge=6, le=168),
    model_type: str = Query(default="xgboost"),
    db: Session = Depends(get_db),
):
    return train_and_forecast_demand(
        db=db, station_id=station_id, horizon_hours=horizon_hours, model_type=model_type
    )


@router.post("/ai/forecast")
def post_demand_forecast(
    payload: DemandForecastRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    return train_and_forecast_demand(
        db=db,
        station_id=payload.station_id,
        horizon_hours=payload.horizon_hours,
        model_type=payload.model_type,
    )


@router.get("/ai/anomaly-detection")
def get_anomalies(
    station_id: Optional[int] = Query(default=None),
    rescan: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    return run_anomaly_detection(db=db, station_id=station_id, rescan_database=rescan)


@router.post("/ai/anomaly-detection")
def run_anomaly_scan(
    payload: AnomalyDetectionRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    return run_anomaly_detection(
        db=db,
        station_id=payload.station_id,
        contamination=payload.contamination,
        rescan_database=True,
    )


@router.post("/ai/anomaly-detection/{anomaly_id}/status")
def update_anomaly_status(
    anomaly_id: int,
    new_status: str = Query(..., pattern="^(open|acknowledged|resolved)$"),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    rec = db.query(AnomalyRecord).filter(AnomalyRecord.id == anomaly_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Anomaly record not found.")
    rec.status = new_status
    db.commit()
    return {"id": rec.id, "status": rec.status}


@router.get("/ai/maintenance")
def get_predictive_maintenance(
    station_id: Optional[int] = Query(default=None),
    recompute: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    return evaluate_predictive_maintenance(db=db, station_id=station_id, recompute=recompute)


@router.post("/ai/maintenance/recompute")
def recompute_maintenance(
    station_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    return evaluate_predictive_maintenance(db=db, station_id=station_id, recompute=True)


@router.get("/ai/overview")
def ai_overview(
    refresh: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return get_ai_intelligence_overview(db=db, refresh_models=refresh)
