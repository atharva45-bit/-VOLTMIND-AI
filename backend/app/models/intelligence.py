from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AIPrediction(Base):
    __tablename__ = "ai_predictions"

    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(100), nullable=False, index=True)
    prediction_type = Column(String(60), nullable=False, index=True)
    station_id = Column(Integer, ForeignKey("charging_stations.id", ondelete="SET NULL"), nullable=True, index=True)
    target_timestamp = Column(DateTime(timezone=True), nullable=True)
    predicted_value = Column(Float, nullable=False)
    confidence_or_r2 = Column(Float, nullable=True)
    mae = Column(Float, nullable=True)
    rmse = Column(Float, nullable=True)
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class AnomalyRecord(Base):
    __tablename__ = "anomaly_records"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("charging_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    station_id = Column(Integer, ForeignKey("charging_stations.id", ondelete="CASCADE"), nullable=False, index=True)
    charger_id = Column(Integer, ForeignKey("chargers.id", ondelete="SET NULL"), nullable=True, index=True)
    severity = Column(String(20), nullable=False, index=True)
    anomaly_score = Column(Float, nullable=False)
    detection_reason = Column(String(300), nullable=False)
    recommended_investigation = Column(String(300), nullable=False)
    status = Column(String(30), nullable=False, default="open", index=True)
    detected_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    session = relationship("ChargingSession", back_populates="anomalies")
    station = relationship("ChargingStation", back_populates="anomalies")
    charger = relationship("Charger", back_populates="anomalies")


class MaintenanceRecord(Base):
    __tablename__ = "maintenance_records"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("charging_stations.id", ondelete="CASCADE"), nullable=False, index=True)
    charger_id = Column(Integer, ForeignKey("chargers.id", ondelete="CASCADE"), nullable=False, index=True)
    risk_level = Column(String(20), nullable=False, index=True)
    health_score = Column(Float, nullable=False)
    observations = Column(String(350), nullable=False)
    inspection_priority = Column(String(40), nullable=False)
    indicator_type = Column(String(80), nullable=False)
    status = Column(String(30), nullable=False, default="open")
    is_predictive_indicator = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    station = relationship("ChargingStation", back_populates="maintenance_records")
    charger = relationship("Charger", back_populates="maintenance_records")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    message = Column(String(350), nullable=False)
    category = Column(String(40), nullable=False, default="system")
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")
