from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class ReservationCreate(BaseModel):
    station_id: int
    charger_id: int
    vehicle_id: Optional[int] = None
    start_time: datetime
    end_time: datetime
    estimated_energy_kwh: Optional[float] = Field(default=25.0, gt=0.5, le=250.0)


class ReservationCancel(BaseModel):
    reason: Optional[str] = Field(default="Cancelled by user", max_length=255)


class ReservationOut(BaseModel):
    id: int
    booking_code: str
    user_id: int
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    station_id: int
    station_name: Optional[str] = None
    charger_id: int
    charger_code: Optional[str] = None
    connector_type: Optional[str] = None
    vehicle_id: Optional[int] = None
    vehicle_name: Optional[str] = None
    start_time: datetime
    end_time: datetime
    estimated_cost: float
    status: str
    cancellation_reason: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class SessionCreateSimulated(BaseModel):
    station_id: int
    charger_id: int
    vehicle_id: Optional[int] = None
    fleet_id: Optional[int] = None
    reservation_id: Optional[int] = None
    energy_consumed_kwh: float = Field(gt=0.1, le=300.0)
    duration_minutes: float = Field(gt=1.0, le=600.0)
    status: str = Field(default="active")


class SessionComplete(BaseModel):
    energy_consumed_kwh: Optional[float] = Field(default=None, gt=0.1, le=300.0)
    duration_minutes: Optional[float] = Field(default=None, gt=1.0, le=600.0)


class ChargingSessionOut(BaseModel):
    id: int
    session_code: str
    user_id: Optional[int] = None
    station_id: int
    station_name: Optional[str] = None
    charger_id: int
    charger_code: Optional[str] = None
    vehicle_id: Optional[int] = None
    vehicle_name: Optional[str] = None
    fleet_id: Optional[int] = None
    reservation_id: Optional[int] = None
    start_time: datetime
    end_time: Optional[datetime] = None
    energy_consumed_kwh: float
    duration_minutes: float
    avg_power_kw: float
    total_cost: float
    status: str
    is_simulated: bool
    created_at: datetime

    model_config = {"from_attributes": True}
