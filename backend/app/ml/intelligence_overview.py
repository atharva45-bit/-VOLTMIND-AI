"""Central AI Intelligence coordinator for model status, metrics, and insights."""
from datetime import datetime, timezone
from typing import Any, Dict

from sqlalchemy.orm import Session

from app.ml.anomaly_detection import run_anomaly_detection
from app.ml.demand_forecasting import train_and_forecast_demand
from app.ml.predictive_maintenance import evaluate_predictive_maintenance
from app.models.intelligence import AIPrediction, AnomalyRecord, MaintenanceRecord
from app.models.operations import ChargingSession


def get_ai_intelligence_overview(db: Session, refresh_models: bool = False) -> Dict[str, Any]:
    if refresh_models or db.query(AnomalyRecord).count() == 0 or db.query(AIPrediction).count() == 0:
        demand_res = train_and_forecast_demand(db, horizon_hours=24, model_type="xgboost")
        anomaly_res = run_anomaly_detection(db, contamination=0.08, rescan_database=True)
        maint_res = evaluate_predictive_maintenance(db, recompute=True)
    else:
        demand_res = train_and_forecast_demand(db, horizon_hours=24, model_type="xgboost")
        anomaly_res = run_anomaly_detection(db, rescan_database=False)
        maint_res = evaluate_predictive_maintenance(db, recompute=False)

    total_sessions = db.query(ChargingSession).count()
    open_anomalies = anomaly_res.get("anomalies_detected", 0)
    high_risk_maint = sum(1 for m in maint_res.get("indicators", []) if m["risk_level"] == "high")
    med_risk_maint = sum(1 for m in maint_res.get("indicators", []) if m["risk_level"] == "medium")

    top_station = demand_res["station_demand"][0] if demand_res.get("station_demand") else None
    top_peak = demand_res["peak_periods"][0] if demand_res.get("peak_periods") else None

    insights = [
        {
            "title": "Demand Concentration",
            "detail": (
                f"{top_station['station_name']} leads next-24h forecasted energy demand at "
                f"{top_station['predicted_energy_kwh']} kWh (model estimate)."
                if top_station
                else "Station demand profile computed from historical sessions."
            ),
            "type": "forecast",
        },
        {
            "title": "Peak Load Window",
            "detail": (
                f"Highest network demand window estimated around {top_peak['label']} "
                f"({top_peak['predicted_energy_kwh']} kWh across ~{top_peak['estimated_sessions']} sessions)."
                if top_peak
                else "Peak window evaluated across 24-hour horizon."
            ),
            "type": "peak",
        },
        {
            "title": "Anomaly Screening",
            "detail": f"Isolation Forest flagged {open_anomalies} anomalous session(s) out of {total_sessions} records for operator review.",
            "type": "anomaly",
        },
        {
            "title": "Predictive Health Indicators",
            "detail": f"{high_risk_maint} high-risk and {med_risk_maint} medium-risk charger inspection indicators identified.",
            "type": "maintenance",
        },
    ]

    return {
        "models": [
            {
                "name": "XGBoost Demand Forecaster",
                "algorithm": "XGBRegressor",
                "status": "trained",
                "last_trained": demand_res.get("trained_at"),
                "dataset_size": demand_res.get("dataset_size", 0),
                "metrics": demand_res.get("comparison_metrics", {}).get("xgboost", demand_res.get("metrics")),
            },
            {
                "name": "Random Forest Demand Forecaster",
                "algorithm": "RandomForestRegressor",
                "status": "trained",
                "last_trained": demand_res.get("trained_at"),
                "dataset_size": demand_res.get("dataset_size", 0),
                "metrics": demand_res.get("comparison_metrics", {}).get("random_forest", {}),
            },
            {
                "name": "Charging Anomaly Detector",
                "algorithm": "IsolationForest (Scikit-learn)",
                "status": "active",
                "last_trained": datetime.now(timezone.utc).isoformat(),
                "dataset_size": total_sessions,
                "metrics": {"anomalies_flagged": open_anomalies},
            },
            {
                "name": "Predictive Maintenance Scorer",
                "algorithm": "Multi-Signal Operational Heuristic",
                "status": "active",
                "last_trained": datetime.now(timezone.utc).isoformat(),
                "dataset_size": maint_res.get("indicators_count", 0),
                "metrics": {"high_risk": high_risk_maint, "medium_risk": med_risk_maint},
            },
        ],
        "demand_summary": {
            "metrics": demand_res.get("metrics"),
            "peak_periods": demand_res.get("peak_periods", []),
            "station_demand": demand_res.get("station_demand", [])[:5],
        },
        "anomaly_summary": {
            "total_flagged": open_anomalies,
            "recent": anomaly_res.get("anomalies", [])[:5],
        },
        "maintenance_summary": {
            "high_risk_count": high_risk_maint,
            "medium_risk_count": med_risk_maint,
            "top_alerts": maint_res.get("indicators", [])[:5],
        },
        "insights": insights,
        "disclaimer": "AI outputs are generated from historical & simulated demonstration datasets for software decision support.",
    }
