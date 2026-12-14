from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Fleet(Base):
    __tablename__ = "fleets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    manager_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    description = Column(String(300), nullable=True)
    region = Column(String(100), nullable=False, default="Nashik Metro")
    status = Column(String(30), nullable=False, default="active")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    manager = relationship("User", back_populates="managed_fleets")
    fleet_vehicles = relationship("FleetVehicle", back_populates="fleet", cascade="all, delete-orphan")
    sessions = relationship("ChargingSession", back_populates="fleet")


class FleetVehicle(Base):
    __tablename__ = "fleet_vehicles"

    id = Column(Integer, primary_key=True, index=True)
    fleet_id = Column(Integer, ForeignKey("fleets.id", ondelete="CASCADE"), nullable=False, index=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True)
    driver_name = Column(String(120), nullable=True)
    assigned_route = Column(String(180), nullable=True)
    operational_status = Column(String(40), nullable=False, default="on_duty")
    utilization_pct = Column(Float, nullable=False, default=65.0)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    fleet = relationship("Fleet", back_populates="fleet_vehicles")
    vehicle = relationship("Vehicle", back_populates="fleet_assignments")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    reference_code = Column(String(50), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    session_id = Column(Integer, ForeignKey("charging_sessions.id", ondelete="SET NULL"), nullable=True, index=True)
    reservation_id = Column(Integer, ForeignKey("reservations.id", ondelete="SET NULL"), nullable=True, index=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), nullable=False, default="INR")
    payment_status = Column(String(40), nullable=False, default="demo_ledger_recorded")
    description = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="transactions")
    session = relationship("ChargingSession", back_populates="transactions")
    reservation = relationship("Reservation", back_populates="transactions")
