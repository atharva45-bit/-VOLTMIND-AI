"""Predictive maintenance risk scoring from historical charger & anomaly records."""
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session, joinedload

from app.models.intelligence import AnomalyRecord, MaintenanceRecord
from app.models.operations import ChargingSession
from app.models.station import Charger


def evaluate_predictive_maintenance(
    db: Session,
    station_id: Optional[int] = None,
    recompute: bool = True,
) -> Dict[str, Any]:
    if not recompute:
        existing = (
            db.query(MaintenanceRecord)
            .options(joinedload(MaintenanceRecord.station), joinedload(MaintenanceRecord.charger))
            .order_by(MaintenanceRecord.health_score.asc())
            .all()
        )
        if existing:
            filtered = [m for m in existing if not station_id or m.station_id == station_id]
            return {
                "indicators_count": len(filtered),
                "indicators": [_serialize_maintenance(m) for m in filtered],
                "disclaimer": "Predictive indicators estimate inspection priority from operational history and are not confirmed hardware faults.",
            }

    chargers = db.query(Charger).options(joinedload(Charger.station)).all()
    sessions = db.query(ChargingSession).all()
    anomalies = db.query(AnomalyRecord).all()

    sess_by_charger: Dict[int, List[ChargingSession]] = {}
    for s in sessions:
        sess_by_charger.setdefault(s.charger_id, []).append(s)

    anom_by_charger: Dict[int, List[AnomalyRecord]] = {}
    for a in anomalies:
        if a.charger_id:
            anom_by_charger.setdefault(a.charger_id, []).append(a)

    db.query(MaintenanceRecord).delete()
    db.flush()

    records: List[MaintenanceRecord] = []
    for ch in chargers:
        ch_sessions = sess_by_charger.get(ch.id, [])
        ch_anomalies = anom_by_charger.get(ch.id, [])

        health = 96.0
        observations: List[str] = []
        indicator_type = "nominal_operation"

        if ch.status == "maintenance":
            health -= 34.0
            observations.append("Charger currently marked in maintenance status")
            indicator_type = "scheduled_or_active_downtime"
        elif ch.status == "offline":
            health -= 45.0
            observations.append("Charger reported offline in station registry")
            indicator_type = "availability_drop"

        if ch_anomalies:
            penalty = min(36.0, len(ch_anomalies) * 14.0)
            health -= penalty
            observations.append(f"{len(ch_anomalies)} statistical session anomaly flag(s) linked to this unit")
            indicator_type = "repeated_session_anomalies"

        if ch_sessions:
            long_low_eff = [
                s for s in ch_sessions if s.duration_minutes > 140 and s.energy_consumed_kwh < 12.0
            ]
            if long_low_eff:
                health -= min(22.0, len(long_low_eff) * 11.0)
                observations.append(
                    f"{len(long_low_eff)} session(s) showed prolonged duration with low energy delivery"
                )
                indicator_type = "power_delivery_derating"

            avg_eff = sum(s.avg_power_kw for s in ch_sessions) / len(ch_sessions)
            if avg_eff < ch.max_power_kw * 0.35:
                health -= 12.0
                observations.append(
                    f"Average delivered power ({avg_eff:.1f} kW) is well below rated {ch.max_power_kw:.0f} kW"
                )

        health = round(max(15.0, min(99.0, health)), 1)
        if health < 60.0:
            risk_level = "high"
            priority = "Priority 1 — Schedule Inspection"
        elif health < 82.0:
            risk_level = "medium"
            priority = "Priority 2 — Monitor & Verify"
        else:
            risk_level = "low"
            priority = "Routine Check"

        if not observations:
            observations.append("Historical session power & duration metrics remain within normal bounds")

        rec = MaintenanceRecord(
            station_id=ch.station_id,
            charger_id=ch.id,
            risk_level=risk_level,
            health_score=health,
            observations="; ".join(observations),
            inspection_priority=priority,
            indicator_type=indicator_type,
            status="open" if risk_level in ("high", "medium") else "healthy",
            is_predictive_indicator=True,
            created_at=datetime.now(timezone.utc),
        )
        db.add(rec)
        records.append(rec)

    db.commit()

    refreshed = (
        db.query(MaintenanceRecord)
        .options(joinedload(MaintenanceRecord.station), joinedload(MaintenanceRecord.charger))
        .order_by(MaintenanceRecord.health_score.asc())
        .all()
    )
    if station_id:
        refreshed = [m for m in refreshed if m.station_id == station_id]

    return {
        "indicators_count": len(refreshed),
        "high_risk_count": sum(1 for m in refreshed if m.risk_level == "high"),
        "medium_risk_count": sum(1 for m in refreshed if m.risk_level == "medium"),
        "indicators": [_serialize_maintenance(m) for m in refreshed],
        "disclaimer": (
            "Maintenance indicators are predictive risk scores derived from historical session patterns "
            "and anomaly flags — not confirmed physical hardware faults."
        ),
    }


def _serialize_maintenance(m: MaintenanceRecord) -> Dict[str, Any]:
    return {
        "id": m.id,
        "station_id": m.station_id,
        "station_name": m.station.name if m.station else None,
        "charger_id": m.charger_id,
        "charger_code": m.charger.charger_code if m.charger else None,
        "connector_type": m.charger.connector_type if m.charger else None,
        "max_power_kw": m.charger.max_power_kw if m.charger else None,
        "charger_status": m.charger.status if m.charger else None,
        "risk_level": m.risk_level,
        "health_score": m.health_score,
        "observations": m.observations,
        "inspection_priority": m.inspection_priority,
        "indicator_type": m.indicator_type,
        "status": m.status,
        "is_predictive_indicator": m.is_predictive_indicator,
        "created_at": m.created_at.isoformat(),
    }
