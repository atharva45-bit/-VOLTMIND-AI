"""Database-backed analytics and CSV export services."""
import csv
import io
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session, joinedload

from app.models.fleet import Fleet, FleetVehicle
from app.models.intelligence import AnomalyRecord, MaintenanceRecord
from app.models.operations import ChargingSession, Reservation
from app.models.station import Charger, ChargingStation


def get_operator_overview(db: Session) -> Dict[str, Any]:
    stations = db.query(ChargingStation).options(joinedload(ChargingStation.chargers)).all()
    chargers = db.query(Charger).all()
    reservations = db.query(Reservation).all()
    sessions = db.query(ChargingSession).options(joinedload(ChargingSession.station)).all()
    anomalies = db.query(AnomalyRecord).filter(AnomalyRecord.status == "open").all()
    maint = db.query(MaintenanceRecord).filter(MaintenanceRecord.risk_level == "high").all()

    total_stations = len(stations)
    total_chargers = len(chargers)
    available_chargers = sum(1 for c in chargers if c.status == "available")
    occupied_chargers = sum(1 for c in chargers if c.status == "occupied")
    maintenance_chargers = sum(1 for c in chargers if c.status == "maintenance")
    active_reservations = sum(1 for r in reservations if r.status in ("confirmed", "pending"))
    active_sessions = sum(1 for s in sessions if s.status == "active")
    total_sessions = len(sessions)
    total_revenue = round(sum(s.total_cost for s in sessions), 2)
    total_energy = round(sum(s.energy_consumed_kwh for s in sessions), 2)
    utilization_pct = round(
        ((occupied_chargers + active_sessions) / max(1, total_chargers)) * 100.0, 1
    )

    # Daily revenue & session trend (last 14 days)
    now = datetime.now(timezone.utc)
    daily_map: Dict[str, Dict[str, Any]] = {}
    for d in range(13, -1, -1):
        day_str = (now - timedelta(days=d)).strftime("%Y-%m-%d")
        daily_map[day_str] = {"date": day_str, "revenue": 0.0, "energy_kwh": 0.0, "sessions": 0}

    for s in sessions:
        day_str = s.start_time.strftime("%Y-%m-%d")
        if day_str in daily_map:
            daily_map[day_str]["revenue"] = round(daily_map[day_str]["revenue"] + s.total_cost, 2)
            daily_map[day_str]["energy_kwh"] = round(daily_map[day_str]["energy_kwh"] + s.energy_consumed_kwh, 2)
            daily_map[day_str]["sessions"] += 1

    # Station comparison
    station_stats: Dict[int, Dict[str, Any]] = {
        st.id: {
            "station_id": st.id,
            "station_name": st.name,
            "city": st.city,
            "chargers": len(st.chargers),
            "available": sum(1 for c in st.chargers if c.status == "available"),
            "sessions": 0,
            "energy_kwh": 0.0,
            "revenue": 0.0,
            "utilization_pct": 0.0,
        }
        for st in stations
    }
    for s in sessions:
        if s.station_id in station_stats:
            row = station_stats[s.station_id]
            row["sessions"] += 1
            row["energy_kwh"] = round(row["energy_kwh"] + s.energy_consumed_kwh, 2)
            row["revenue"] = round(row["revenue"] + s.total_cost, 2)

    for row in station_stats.values():
        # Relative 30-day capacity utilization approximation
        cap_sessions = max(1, row["chargers"] * 12)
        row["utilization_pct"] = round(min(100.0, (row["sessions"] / cap_sessions) * 100.0), 1)

    return {
        "kpis": {
            "total_stations": total_stations,
            "total_chargers": total_chargers,
            "available_chargers": available_chargers,
            "occupied_chargers": occupied_chargers,
            "maintenance_chargers": maintenance_chargers,
            "active_reservations": active_reservations,
            "active_sessions": active_sessions,
            "total_sessions": total_sessions,
            "total_revenue_inr": total_revenue,
            "total_energy_kwh": total_energy,
            "station_utilization_pct": utilization_pct,
            "open_anomalies": len(anomalies),
            "high_risk_maintenance": len(maint),
        },
        "daily_trend": list(daily_map.values()),
        "station_breakdown": sorted(station_stats.values(), key=lambda x: x["revenue"], reverse=True),
        "is_demo_data": True,
    }


def get_filtered_analytics(
    db: Session,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    station_id: Optional[int] = None,
    fleet_id: Optional[int] = None,
    connector_type: Optional[str] = None,
) -> Dict[str, Any]:
    query = db.query(ChargingSession).options(
        joinedload(ChargingSession.station),
        joinedload(ChargingSession.charger),
        joinedload(ChargingSession.fleet),
    )

    if start_date:
        query = query.filter(ChargingSession.start_time >= start_date)
    if end_date:
        query = query.filter(ChargingSession.start_time <= end_date)
    if station_id:
        query = query.filter(ChargingSession.station_id == station_id)
    if fleet_id:
        query = query.filter(ChargingSession.fleet_id == fleet_id)

    sessions = query.order_by(ChargingSession.start_time.asc()).all()
    if connector_type:
        sessions = [
            s for s in sessions if s.charger and s.charger.connector_type.lower() == connector_type.lower()
        ]

    # Hourly peak distribution
    hourly = [{"hour": h, "sessions": 0, "energy_kwh": 0.0, "revenue": 0.0} for h in range(24)]
    daily: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"date": "", "sessions": 0, "energy_kwh": 0.0, "revenue": 0.0})
    by_station: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"station_name": "", "sessions": 0, "energy_kwh": 0.0, "revenue": 0.0})
    by_connector: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"connector_type": "", "sessions": 0, "energy_kwh": 0.0, "revenue": 0.0})

    for s in sessions:
        h = s.start_time.hour
        hourly[h]["sessions"] += 1
        hourly[h]["energy_kwh"] = round(hourly[h]["energy_kwh"] + s.energy_consumed_kwh, 2)
        hourly[h]["revenue"] = round(hourly[h]["revenue"] + s.total_cost, 2)

        d_str = s.start_time.strftime("%Y-%m-%d")
        daily[d_str]["date"] = d_str
        daily[d_str]["sessions"] += 1
        daily[d_str]["energy_kwh"] = round(daily[d_str]["energy_kwh"] + s.energy_consumed_kwh, 2)
        daily[d_str]["revenue"] = round(daily[d_str]["revenue"] + s.total_cost, 2)

        st_name = s.station.name if s.station else f"Station {s.station_id}"
        by_station[st_name]["station_name"] = st_name
        by_station[st_name]["sessions"] += 1
        by_station[st_name]["energy_kwh"] = round(by_station[st_name]["energy_kwh"] + s.energy_consumed_kwh, 2)
        by_station[st_name]["revenue"] = round(by_station[st_name]["revenue"] + s.total_cost, 2)

        conn = s.charger.connector_type if s.charger else "Unknown"
        by_connector[conn]["connector_type"] = conn
        by_connector[conn]["sessions"] += 1
        by_connector[conn]["energy_kwh"] = round(by_connector[conn]["energy_kwh"] + s.energy_consumed_kwh, 2)
        by_connector[conn]["revenue"] = round(by_connector[conn]["revenue"] + s.total_cost, 2)

    # Fleet report summary
    fleets = db.query(Fleet).options(joinedload(Fleet.fleet_vehicles)).all()
    fleet_summary = []
    for fl in fleets:
        f_sessions = [s for s in sessions if s.fleet_id == fl.id]
        fleet_summary.append(
            {
                "fleet_id": fl.id,
                "fleet_name": fl.name,
                "region": fl.region,
                "vehicle_count": len(fl.fleet_vehicles),
                "sessions": len(f_sessions),
                "energy_kwh": round(sum(s.energy_consumed_kwh for s in f_sessions), 2),
                "revenue_inr": round(sum(s.total_cost for s in f_sessions), 2),
            }
        )

    total_rev = round(sum(s.total_cost for s in sessions), 2)
    total_energy = round(sum(s.energy_consumed_kwh for s in sessions), 2)
    avg_dur = round(sum(s.duration_minutes for s in sessions) / len(sessions), 1) if sessions else 0.0

    return {
        "summary": {
            "total_sessions": len(sessions),
            "total_revenue_inr": total_rev,
            "total_energy_kwh": total_energy,
            "avg_duration_minutes": avg_dur,
        },
        "hourly_distribution": hourly,
        "daily_trends": sorted(daily.values(), key=lambda x: x["date"]),
        "station_comparison": sorted(by_station.values(), key=lambda x: x["revenue"], reverse=True),
        "connector_breakdown": list(by_connector.values()),
        "fleet_performance": fleet_summary,
        "is_demo_data": True,
    }


def export_sessions_csv(
    db: Session,
    station_id: Optional[int] = None,
    fleet_id: Optional[int] = None,
    connector_type: Optional[str] = None,
) -> str:
    query = db.query(ChargingSession).options(
        joinedload(ChargingSession.station),
        joinedload(ChargingSession.charger),
        joinedload(ChargingSession.vehicle),
    )
    if station_id:
        query = query.filter(ChargingSession.station_id == station_id)
    if fleet_id:
        query = query.filter(ChargingSession.fleet_id == fleet_id)
    sessions = query.order_by(ChargingSession.start_time.desc()).all()
    if connector_type:
        sessions = [
            s for s in sessions if s.charger and s.charger.connector_type.lower() == connector_type.lower()
        ]

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "session_code",
            "station_name",
            "charger_code",
            "connector_type",
            "vehicle_name",
            "start_time",
            "end_time",
            "duration_minutes",
            "energy_consumed_kwh",
            "avg_power_kw",
            "total_cost_inr",
            "status",
            "is_simulated",
        ]
    )
    for s in sessions:
        writer.writerow(
            [
                s.session_code,
                s.station.name if s.station else s.station_id,
                s.charger.charger_code if s.charger else s.charger_id,
                s.charger.connector_type if s.charger else "",
                s.vehicle.name if s.vehicle else "",
                s.start_time.isoformat(),
                s.end_time.isoformat() if s.end_time else "",
                s.duration_minutes,
                s.energy_consumed_kwh,
                s.avg_power_kw,
                s.total_cost,
                s.status,
                s.is_simulated,
            ]
        )
    return output.getvalue()
