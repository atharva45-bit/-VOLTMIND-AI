from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    manufacturer = Column(String(100), nullable=False)
    model = Column(String(100), nullable=False)
    battery_capacity_kwh = Column(Float, nullable=False)
    battery_percentage = Column(Float, nullable=False, default=75.0)
    energy_consumption_kwh_per_100km = Column(Float, nullable=False)
    connector_type = Column(String(50), nullable=False)
    max_charging_speed_kw = Column(Float, nullable=False)
    registration_number = Column(String(40), nullable=False, index=True)
    is_active_vehicle = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    owner = relationship("User", back_populates="vehicles")
    reservations = relationship("Reservation", back_populates="vehicle")
    sessions = relationship("ChargingSession", back_populates="vehicle")
    fleet_assignments = relationship("FleetVehicle", back_populates="vehicle", cascade="all, delete-orphan")
