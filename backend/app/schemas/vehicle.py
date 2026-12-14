from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class VehicleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    manufacturer: str = Field(min_length=2, max_length=100)
    model: str = Field(min_length=1, max_length=100)
    battery_capacity_kwh: float = Field(gt=5.0, le=300.0)
    battery_percentage: float = Field(ge=0.0, le=100.0, default=75.0)
    energy_consumption_kwh_per_100km: float = Field(gt=5.0, le=80.0)
    connector_type: str = Field(min_length=2, max_length=50)
    max_charging_speed_kw: float = Field(gt=1.0, le=500.0)
    registration_number: str = Field(min_length=3, max_length=40)
    is_active_vehicle: bool = False


class VehicleUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    manufacturer: Optional[str] = Field(default=None, min_length=2, max_length=100)
    model: Optional[str] = Field(default=None, min_length=1, max_length=100)
    battery_capacity_kwh: Optional[float] = Field(default=None, gt=5.0, le=300.0)
    battery_percentage: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    energy_consumption_kwh_per_100km: Optional[float] = Field(default=None, gt=5.0, le=80.0)
    connector_type: Optional[str] = Field(default=None, min_length=2, max_length=50)
    max_charging_speed_kw: Optional[float] = Field(default=None, gt=1.0, le=500.0)
    registration_number: Optional[str] = Field(default=None, min_length=3, max_length=40)
    is_active_vehicle: Optional[bool] = None


class VehicleOut(BaseModel):
    id: int
    user_id: int
    name: str
    manufacturer: str
    model: str
    battery_capacity_kwh: float
    battery_percentage: float
    energy_consumption_kwh_per_100km: float
    connector_type: str
    max_charging_speed_kw: float
    registration_number: str
    is_active_vehicle: bool
    estimated_range_km: float = 0.0
    available_energy_kwh: float = 0.0
    is_simulated_battery: bool = True
    created_at: datetime

    model_config = {"from_attributes": True}
