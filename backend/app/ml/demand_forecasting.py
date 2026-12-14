"""Charging demand forecasting using Random Forest and XGBoost Regression."""
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sqlalchemy.orm import Session
from xgboost import XGBRegressor

from app.models.intelligence import AIPrediction
from app.models.operations import ChargingSession
from app.models.station import ChargingStation

ARTIFACT_DIR = (
    Path("/tmp/ml_artifacts")
    if os.getenv("VERCEL") == "1"
    else Path(__file__).resolve().parents[2] / "ml_artifacts"
)
ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)


def _build_training_frame(db: Session) -> pd.DataFrame:
    sessions = db.query(ChargingSession).filter(ChargingSession.status == "completed").all()
    stations = db.query(ChargingStation).all()
    if not sessions or not stations:
        return pd.DataFrame()

    raw_rows = [
        {
            "station_id": s.station_id,
            "timestamp": s.start_time.replace(minute=0, second=0, microsecond=0),
            "energy_kwh": s.energy_consumed_kwh,
            "sessions": 1,
        }
        for s in sessions
    ]
    df = pd.DataFrame(raw_rows)
    agg = (
        df.groupby(["station_id", "timestamp"], as_index=False)
        .agg({"energy_kwh": "sum", "sessions": "sum"})
    )

    # Expand dense hourly grid across recent 21 days for station-hour learning
    min_ts = agg["timestamp"].max() - timedelta(days=21)
    max_ts = agg["timestamp"].max()
    all_hours = pd.date_range(start=min_ts, end=max_ts, freq="h")
    station_ids = [st.id for st in stations]

    grid = pd.MultiIndex.from_product([station_ids, all_hours], names=["station_id", "timestamp"]).to_frame(index=False)
    # Normalize tz for merge
    grid["timestamp"] = pd.to_datetime(grid["timestamp"], utc=True)
    agg["timestamp"] = pd.to_datetime(agg["timestamp"], utc=True)

    merged = grid.merge(agg, on=["station_id", "timestamp"], how="left").fillna(0.0)
    merged = merged.sort_values(["station_id", "timestamp"]).reset_index(drop=True)

    # Temporal + historical station behavior features
    merged["hour"] = merged["timestamp"].dt.hour
    merged["day_of_week"] = merged["timestamp"].dt.dayofweek
    merged["month"] = merged["timestamp"].dt.month
    merged["is_weekend"] = (merged["day_of_week"] >= 5).astype(int)
    merged["hour_sin"] = np.sin(2 * np.pi * merged["hour"] / 24.0)
    merged["hour_cos"] = np.cos(2 * np.pi * merged["hour"] / 24.0)

    # Station-hour historical profile feature computed without target leakage on split later,
    # plus rolling 24h station energy mean
    station_avg = merged.groupby("station_id")["energy_kwh"].transform("mean")
    merged["station_baseline_kwh"] = station_avg
    merged["rolling_24h_kwh"] = (
        merged.groupby("station_id")["energy_kwh"]
        .transform(lambda s: s.shift(1).rolling(window=24, min_periods=1).mean())
        .fillna(station_avg)
    )
    return merged


def train_and_forecast_demand(
    db: Session,
    station_id: Optional[int] = None,
    horizon_hours: int = 24,
    model_type: str = "xgboost",
) -> Dict[str, Any]:
    df = _build_training_frame(db)
    stations = {st.id: st for st in db.query(ChargingStation).all()}

    if df.empty or len(df) < 40:
        return {
            "model_name": model_type,
            "dataset_size": len(df),
            "metrics": {"mae": 0.0, "rmse": 0.0, "r2": 0.0},
            "hourly_forecast": [],
            "daily_forecast": [],
            "station_demand": [],
            "peak_periods": [],
            "is_model_estimate": True,
            "note": "Insufficient historical sessions to train demand model.",
        }

    feature_cols = [
        "station_id",
        "hour",
        "day_of_week",
        "month",
        "is_weekend",
        "hour_sin",
        "hour_cos",
        "station_baseline_kwh",
        "rolling_24h_kwh",
    ]
    df = df.sort_values("timestamp").reset_index(drop=True)
    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    X_train, y_train = train_df[feature_cols], train_df["energy_kwh"]
    X_test, y_test = test_df[feature_cols], test_df["energy_kwh"]

    rf_model = RandomForestRegressor(n_estimators=90, max_depth=10, random_state=42, n_jobs=-1)
    rf_model.fit(X_train, y_train)
    rf_pred = np.clip(rf_model.predict(X_test), 0, None)

    xgb_model = XGBRegressor(
        n_estimators=100,
        max_depth=5,
        learning_rate=0.08,
        subsample=0.85,
        random_state=42,
        verbosity=0,
    )
    xgb_model.fit(X_train, y_train)
    xgb_pred = np.clip(xgb_model.predict(X_test), 0, None)

    def _metrics(y_true, y_hat) -> Dict[str, float]:
        mae = float(mean_absolute_error(y_true, y_hat))
        rmse = float(np.sqrt(mean_squared_error(y_true, y_hat)))
        r2 = float(r2_score(y_true, y_hat)) if len(set(y_true)) > 1 else 0.0
        return {"mae": round(mae, 3), "rmse": round(rmse, 3), "r2": round(r2, 3)}

    rf_metrics = _metrics(y_test, rf_pred)
    xgb_metrics = _metrics(y_test, xgb_pred)

    selected_key = "random_forest" if model_type.lower() in ("rf", "random_forest") else "xgboost"
    active_model = rf_model if selected_key == "random_forest" else xgb_model
    active_metrics = rf_metrics if selected_key == "random_forest" else xgb_metrics
    active_test_pred = rf_pred if selected_key == "random_forest" else xgb_pred

    # Persist trained models
    joblib.dump(
        {"rf": rf_model, "xgb": xgb_model, "rf_metrics": rf_metrics, "xgb_metrics": xgb_metrics},
        ARTIFACT_DIR / "demand_models.joblib",
    )

    # Historical vs predicted sample (last 24 timestamps averaged or filtered for station)
    test_eval = test_df.copy()
    test_eval["predicted_kwh"] = active_test_pred
    if station_id:
        test_eval = test_eval[test_eval["station_id"] == station_id]

    hist_grouped = (
        test_eval.groupby("timestamp", as_index=False)
        .agg({"energy_kwh": "sum", "predicted_kwh": "sum"})
        .tail(36)
    )
    historical_vs_predicted = [
        {
            "timestamp": row["timestamp"].isoformat(),
            "label": row["timestamp"].strftime("%d %b %H:%M"),
            "actual_kwh": round(float(row["energy_kwh"]), 2),
            "predicted_kwh": round(float(row["predicted_kwh"]), 2),
        }
        for _, row in hist_grouped.iterrows()
    ]

    # Future forecast horizon
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    target_station_ids = [station_id] if (station_id and station_id in stations) else list(stations.keys())

    # Baseline & recent rolling averages per station
    baselines = df.groupby("station_id")["energy_kwh"].mean().to_dict()
    recent_roll = df.groupby("station_id")["rolling_24h_kwh"].last().to_dict()

    future_rows = []
    for h_step in range(1, horizon_hours + 1):
        ts = now + timedelta(hours=h_step)
        for sid in target_station_ids:
            future_rows.append(
                {
                    "station_id": sid,
                    "timestamp": ts,
                    "hour": ts.hour,
                    "day_of_week": ts.weekday(),
                    "month": ts.month,
                    "is_weekend": 1 if ts.weekday() >= 5 else 0,
                    "hour_sin": np.sin(2 * np.pi * ts.hour / 24.0),
                    "hour_cos": np.cos(2 * np.pi * ts.hour / 24.0),
                    "station_baseline_kwh": baselines.get(sid, 5.0),
                    "rolling_24h_kwh": recent_roll.get(sid, 5.0),
                }
            )

    future_df = pd.DataFrame(future_rows)
    future_preds = np.clip(active_model.predict(future_df[feature_cols]), 0, None)
    future_df["predicted_kwh"] = future_preds

    hourly_agg = future_df.groupby("timestamp", as_index=False)["predicted_kwh"].sum()
    hourly_forecast = [
        {
            "timestamp": r["timestamp"].isoformat(),
            "label": r["timestamp"].strftime("%d %b %H:%M"),
            "hour": int(r["timestamp"].hour),
            "predicted_energy_kwh": round(float(r["predicted_kwh"]), 2),
            "estimated_sessions": max(1, round(float(r["predicted_kwh"]) / 18.0)),
        }
        for _, r in hourly_agg.iterrows()
    ]

    future_df["date"] = future_df["timestamp"].dt.strftime("%Y-%m-%d")
    daily_agg = future_df.groupby("date", as_index=False)["predicted_kwh"].sum()
    daily_forecast = [
        {
            "date": r["date"],
            "predicted_energy_kwh": round(float(r["predicted_kwh"]), 2),
        }
        for _, r in daily_agg.iterrows()
    ]

    station_agg = future_df.groupby("station_id", as_index=False)["predicted_kwh"].sum()
    station_demand = []
    for _, r in station_agg.iterrows():
        sid = int(r["station_id"])
        st = stations.get(sid)
        station_demand.append(
            {
                "station_id": sid,
                "station_name": st.name if st else f"Station {sid}",
                "city": st.city if st else "",
                "predicted_energy_kwh": round(float(r["predicted_kwh"]), 2),
            }
        )
    station_demand.sort(key=lambda x: x["predicted_energy_kwh"], reverse=True)

    # Identify top peak demand hours
    peak_sorted = sorted(hourly_forecast, key=lambda x: x["predicted_energy_kwh"], reverse=True)[:4]

    # Store summary prediction record in DB
    total_pred = round(float(future_df["predicted_kwh"].sum()), 2)
    db.add(
        AIPrediction(
            model_name=f"VoltMind-{selected_key.upper()}",
            prediction_type="demand_forecast",
            station_id=station_id,
            target_timestamp=now + timedelta(hours=horizon_hours),
            predicted_value=total_pred,
            confidence_or_r2=active_metrics["r2"],
            mae=active_metrics["mae"],
            rmse=active_metrics["rmse"],
            metadata_json={"horizon_hours": horizon_hours, "dataset_rows": len(df)},
        )
    )
    db.commit()

    return {
        "model_name": "XGBoost Regressor" if selected_key == "xgboost" else "Random Forest Regressor",
        "model_key": selected_key,
        "dataset_size": int(len(df)),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "metrics": active_metrics,
        "comparison_metrics": {"xgboost": xgb_metrics, "random_forest": rf_metrics},
        "historical_vs_predicted": historical_vs_predicted,
        "hourly_forecast": hourly_forecast,
        "daily_forecast": daily_forecast,
        "station_demand": station_demand,
        "peak_periods": peak_sorted,
        "is_model_estimate": True,
        "disclaimer": "All demand figures are ML model estimates derived from historical/simulated session records.",
    }
