from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ChargingStation(Base):
    __tablename__ = "charging_stations"

    id = Column(Integer, primary_key=True, index=True)
    operator_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    name = Column(String(180), nullable=False, index=True)
    address = Column(String(300), nullable=False)
    city = Column(String(100), nullable=False, index=True)
    state = Column(String(100), nullable=False, default="Maharashtra")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    operating_hours = Column(String(100), nullable=False, default="24/7")
    status = Column(String(30), nullable=False, default="active", index=True)
    rating = Column(Float, nullable=False, default=4.5)
    price_per_kwh = Column(Float, nullable=False, default=16.0)
    is_demo_data = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    operator = relationship("User", back_populates="operated_stations")
    chargers = relationship("Charger", back_populates="station", cascade="all, delete-orphan")
    reservations = relationship("Reservation", back_populates="station")
    sessions = relationship("ChargingSession", back_populates="station")
    anomalies = relationship("AnomalyRecord", back_populates="station")
    maintenance_records = relationship("MaintenanceRecord", back_populates="station")


class Charger(Base):
    __tablename__ = "chargers"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("charging_stations.id", ondelete="CASCADE"), nullable=False, index=True)
    charger_code = Column(String(50), nullable=False)
    connector_type = Column(String(50), nullable=False, index=True)
    max_power_kw = Column(Float, nullable=False)
    price_per_kwh = Column(Float, nullable=False)
    status = Column(String(30), nullable=False, default="available", index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    station = relationship("ChargingStation", back_populates="chargers")
    reservations = relationship("Reservation", back_populates="charger")
    sessions = relationship("ChargingSession", back_populates="charger")
    anomalies = relationship("AnomalyRecord", back_populates="charger")
    maintenance_records = relationship("MaintenanceRecord", back_populates="charger")
