"""Charging session anomaly detection using Scikit-learn Isolation Forest."""
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sqlalchemy.orm import Session, joinedload

from app.models.intelligence import AnomalyRecord
from app.models.operations import ChargingSession


def run_anomaly_detection(
    db: Session,
    station_id: Optional[int] = None,
    contamination: float = 0.08,
    rescan_database: bool = True,
) -> Dict[str, Any]:
    existing_records = (
        db.query(AnomalyRecord)
        .options(
            joinedload(AnomalyRecord.session),
            joinedload(AnomalyRecord.station),
            joinedload(AnomalyRecord.charger),
        )
        .order_by(AnomalyRecord.detected_at.desc())
        .all()
    )

    if not rescan_database and existing_records:
        filtered = [r for r in existing_records if not station_id or r.station_id == station_id]
        return {
            "model_name": "Scikit-learn IsolationForest",
            "analyzed_sessions": db.query(ChargingSession).count(),
            "anomalies_detected": len(filtered),
            "anomalies": [_serialize_anomaly(r) for r in filtered],
            "note": "Anomalies represent statistical deviations in session metrics, not confirmed hardware faults.",
        }

    query = db.query(ChargingSession).options(
        joinedload(ChargingSession.station),
        joinedload(ChargingSession.charger),
    )
    sessions = query.all()
    if len(sessions) < 10:
        return {
            "model_name": "Scikit-learn IsolationForest",
            "analyzed_sessions": len(sessions),
            "anomalies_detected": 0,
            "anomalies": [],
            "note": "Insufficient sessions for Isolation Forest scoring.",
        }

    rows = []
    for s in sessions:
        tariff = s.charger.price_per_kwh if s.charger else 16.0
        expected_cost = s.energy_consumed_kwh * tariff
        cost_ratio = s.total_cost / max(1.0, expected_cost)
        dur_per_kwh = s.duration_minutes / max(0.5, s.energy_consumed_kwh)
        rows.append(
            {
                "session": s,
                "duration_minutes": s.duration_minutes,
                "energy_consumed_kwh": s.energy_consumed_kwh,
                "avg_power_kw": s.avg_power_kw,
                "cost_ratio": cost_ratio,
                "dur_per_kwh": dur_per_kwh,
            }
        )

    df = pd.DataFrame(rows)
    feature_cols = ["duration_minutes", "energy_consumed_kwh", "avg_power_kw", "cost_ratio", "dur_per_kwh"]
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(df[feature_cols])

    iso = IsolationForest(contamination=contamination, random_state=42, n_estimators=150)
    preds = iso.fit_predict(X_scaled)
    scores = iso.decision_function(X_scaled)

    # Clear old open records on rescan to avoid duplicates
    db.query(AnomalyRecord).delete()
    db.flush()

    detected: List[AnomalyRecord] = []
    mean_dur_per_kwh = float(df["dur_per_kwh"].median())
    mean_power = float(df["avg_power_kw"].median())

    for idx, pred in enumerate(preds):
        if pred != -1:
            continue
        s: ChargingSession = df.iloc[idx]["session"]
        score = round(float(-scores[idx]), 4)
        dur_ratio = float(df.iloc[idx]["dur_per_kwh"])
        cost_r = float(df.iloc[idx]["cost_ratio"])
        charger_max = s.charger.max_power_kw if s.charger else 60.0

        if dur_ratio > mean_dur_per_kwh * 2.5:
            reason = (
                f"Extended session duration ({s.duration_minutes:.0f} min) with low energy transfer "
                f"({s.energy_consumed_kwh:.1f} kWh; {dur_ratio:.1f} min/kWh vs {mean_dur_per_kwh:.1f} median)."
            )
            investigation = "Review session logs for idle connection time, connector throttling, or vehicle BMS tapering."
        elif s.avg_power_kw > charger_max * 1.15 or s.avg_power_kw > mean_power * 2.0:
            reason = (
                f"Unusual average power calculation ({s.avg_power_kw:.1f} kW) relative to rated "
                f"charger output ({charger_max:.0f} kW)."
            )
            investigation = "Audit telemetry metering accuracy and session timestamp synchronization."
        elif cost_r > 1.25 or cost_r < 0.75:
            reason = f"Billing-to-energy ratio deviation ({cost_r:.2f}x expected tariff calculation)."
            investigation = "Verify tariff rule applied during session window and idle-fee ledger adjustments."
        else:
            reason = "Multi-feature session profile diverges from station historical distribution."
            investigation = "Inspect session metadata and compare with peer sessions on the same charger."

        severity = "high" if score >= 0.12 else ("medium" if score >= 0.05 else "low")
        rec = AnomalyRecord(
            session_id=s.id,
            station_id=s.station_id,
            charger_id=s.charger_id,
            severity=severity,
            anomaly_score=score,
            detection_reason=reason,
            recommended_investigation=investigation,
            status="open",
            detected_at=datetime.now(timezone.utc),
        )
        db.add(rec)
        detected.append(rec)

    db.commit()

    refreshed = (
        db.query(AnomalyRecord)
        .options(
            joinedload(AnomalyRecord.session),
            joinedload(AnomalyRecord.station),
            joinedload(AnomalyRecord.charger),
        )
        .order_by(AnomalyRecord.anomaly_score.desc())
        .all()
    )
    if station_id:
        refreshed = [r for r in refreshed if r.station_id == station_id]

    return {
        "model_name": "Scikit-learn IsolationForest",
        "analyzed_sessions": len(sessions),
        "anomalies_detected": len(refreshed),
        "anomalies": [_serialize_anomaly(r) for r in refreshed],
        "note": (
            "Anomaly flags highlight statistical outliers in charging session behavior "
            "for operator review; they do not confirm physical hardware failure."
        ),
    }


def _serialize_anomaly(r: AnomalyRecord) -> Dict[str, Any]:
    return {
        "id": r.id,
        "session_id": r.session_id,
        "session_code": r.session.session_code if r.session else None,
        "station_id": r.station_id,
        "station_name": r.station.name if r.station else None,
        "charger_id": r.charger_id,
        "charger_code": r.charger.charger_code if r.charger else None,
        "energy_consumed_kwh": r.session.energy_consumed_kwh if r.session else None,
        "duration_minutes": r.session.duration_minutes if r.session else None,
        "avg_power_kw": r.session.avg_power_kw if r.session else None,
        "total_cost": r.session.total_cost if r.session else None,
        "severity": r.severity,
        "anomaly_score": r.anomaly_score,
        "detection_reason": r.detection_reason,
        "recommended_investigation": r.recommended_investigation,
        "status": r.status,
        "detected_at": r.detected_at.isoformat(),
    }
