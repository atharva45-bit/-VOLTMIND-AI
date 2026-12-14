from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class FleetCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: Optional[str] = Field(default=None, max_length=300)
    region: str = Field(default="Nashik Metro", max_length=100)
    status: str = Field(default="active")


class FleetUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    description: Optional[str] = Field(default=None, max_length=300)
    region: Optional[str] = Field(default=None, max_length=100)
    status: Optional[str] = None


class FleetVehicleAssign(BaseModel):
    vehicle_id: int
    driver_name: Optional[str] = Field(default=None, max_length=120)
    assigned_route: Optional[str] = Field(default=None, max_length=180)
    operational_status: str = Field(default="on_duty")
    utilization_pct: float = Field(ge=0.0, le=100.0, default=65.0)


class FleetVehicleOut(BaseModel):
    id: int
    fleet_id: int
    vehicle_id: int
    vehicle_name: str
    registration_number: str
    battery_percentage: float
    estimated_range_km: float
    connector_type: str
    driver_name: Optional[str] = None
    assigned_route: Optional[str] = None
    operational_status: str
    utilization_pct: float
    needs_charging: bool

    model_config = {"from_attributes": True}


class FleetOut(BaseModel):
    id: int
    name: str
    manager_id: Optional[int] = None
    manager_name: Optional[str] = None
    description: Optional[str] = None
    region: str
    status: str
    vehicle_count: int = 0
    total_energy_kwh: float = 0.0
    total_charging_expense: float = 0.0
    avg_utilization_pct: float = 0.0
    vehicles_needing_charge: int = 0
    vehicles: List[FleetVehicleOut] = []
    created_at: datetime

    model_config = {"from_attributes": True}
