from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class ChargerCreate(BaseModel):
    charger_code: str = Field(min_length=2, max_length=50)
    connector_type: str = Field(min_length=2, max_length=50)
    max_power_kw: float = Field(gt=1.0, le=500.0)
    price_per_kwh: float = Field(gt=0.0, le=200.0)
    status: str = Field(default="available")


class ChargerUpdate(BaseModel):
    charger_code: Optional[str] = Field(default=None, min_length=2, max_length=50)
    connector_type: Optional[str] = Field(default=None, min_length=2, max_length=50)
    max_power_kw: Optional[float] = Field(default=None, gt=1.0, le=500.0)
    price_per_kwh: Optional[float] = Field(default=None, gt=0.0, le=200.0)
    status: Optional[str] = None


class ChargerOut(BaseModel):
    id: int
    station_id: int
    charger_code: str
    connector_type: str
    max_power_kw: float
    price_per_kwh: float
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class StationCreate(BaseModel):
    name: str = Field(min_length=3, max_length=180)
    address: str = Field(min_length=5, max_length=300)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(default="Maharashtra", max_length=100)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    operating_hours: str = Field(default="24/7", max_length=100)
    status: str = Field(default="active")
    rating: float = Field(ge=0.0, le=5.0, default=4.5)
    price_per_kwh: float = Field(gt=0.0, le=200.0)
    is_demo_data: bool = True


class StationUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=180)
    address: Optional[str] = Field(default=None, min_length=5, max_length=300)
    city: Optional[str] = Field(default=None, min_length=2, max_length=100)
    state: Optional[str] = Field(default=None, max_length=100)
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    operating_hours: Optional[str] = Field(default=None, max_length=100)
    status: Optional[str] = None
    rating: Optional[float] = Field(default=None, ge=0.0, le=5.0)
    price_per_kwh: Optional[float] = Field(default=None, gt=0.0, le=200.0)


class StationOut(BaseModel):
    id: int
    operator_id: Optional[int] = None
    name: str
    address: str
    city: str
    state: str
    latitude: float
    longitude: float
    operating_hours: str
    status: str
    rating: float
    price_per_kwh: float
    is_demo_data: bool
    total_chargers: int = 0
    available_chargers: int = 0
    max_speed_kw: float = 0.0
    connector_types: List[str] = []
    distance_km: Optional[float] = None
    chargers: List[ChargerOut] = []
    created_at: datetime

    model_config = {"from_attributes": True}
