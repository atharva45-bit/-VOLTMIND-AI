from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RecommendationWeights(BaseModel):
    availability: float = Field(ge=0.0, le=1.0, default=0.25)
    distance: float = Field(ge=0.0, le=1.0, default=0.25)
    price: float = Field(ge=0.0, le=1.0, default=0.15)
    speed: float = Field(ge=0.0, le=1.0, default=0.20)
    compatibility: float = Field(ge=0.0, le=1.0, default=0.15)


class RecommendationRequest(BaseModel):
    latitude: float = Field(default=19.9975, ge=-90.0, le=90.0)
    longitude: float = Field(default=73.7898, ge=-180.0, le=180.0)
    connector_type: Optional[str] = None
    min_power_kw: Optional[float] = Field(default=None, ge=0.0)
    max_price_per_kwh: Optional[float] = Field(default=None, gt=0.0)
    energy_needed_kwh: float = Field(default=25.0, gt=1.0, le=200.0)
    top_k: int = Field(default=5, ge=1, le=20)
    weights: Optional[RecommendationWeights] = None


class RoutePlanRequest(BaseModel):
    origin_name: str = Field(min_length=2, max_length=150)
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    destination_name: str = Field(min_length=2, max_length=150)
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    vehicle_id: int
    current_battery_pct: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    min_arrival_battery_pct: float = Field(default=20.0, ge=5.0, le=80.0)


class BatteryRangeRequest(BaseModel):
    vehicle_id: Optional[int] = None
    battery_capacity_kwh: Optional[float] = Field(default=None, gt=5.0, le=300.0)
    battery_percentage: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    energy_consumption_kwh_per_100km: Optional[float] = Field(default=None, gt=5.0, le=80.0)
    trip_distance_km: float = Field(default=120.0, ge=1.0, le=2000.0)


class DemandForecastRequest(BaseModel):
    station_id: Optional[int] = None
    horizon_hours: int = Field(default=24, ge=6, le=168)
    model_type: str = Field(default="xgboost")


class AnomalyDetectionRequest(BaseModel):
    station_id: Optional[int] = None
    contamination: float = Field(default=0.08, ge=0.01, le=0.3)
    rescan_database: bool = False


class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    category: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}
