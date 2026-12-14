"""Geospatial distance, battery range, and route planning utilities."""
import math
from typing import Any, Dict, List, Optional, Tuple
import httpx
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.station import ChargingStation
from app.models.vehicle import Vehicle

# Well-known Maharashtra / India city & Nashik locality coordinate dictionary for offline fallback
KNOWN_LOCATIONS: Dict[str, Tuple[float, float]] = {
    "nashik": (19.9975, 73.7898),
    "college road": (19.9993, 73.7634),
    "college road, nashik": (19.9993, 73.7634),
    "nashik road": (19.9532, 73.8415),
    "satpur": (20.0086, 73.7248),
    "gangapur road": (20.0135, 73.7482),
    "panchavati": (20.0112, 73.7945),
    "ambad": (19.9612, 73.7429),
    "igatpuri": (19.6967, 73.5624),
    "sinnar": (19.8453, 73.9986),
    "shirdi": (19.7645, 74.4762),
    "pune": (18.5204, 73.8567),
    "hinjewadi": (18.5913, 73.7389),
    "mumbai": (19.0760, 72.8777),
    "bkc mumbai": (19.0653, 72.8682),
    "thane": (19.2183, 72.9781),
    "aurangabad": (19.8762, 75.3433),
    "chhatrapati sambhajinagar": (19.8762, 75.3433),
    "trimbakeshwar": (19.9322, 73.5306),
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance between two coordinates in kilometers."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def resolve_location(name: str, lat: Optional[float], lng: Optional[float]) -> Tuple[float, float, str]:
    if lat is not None and lng is not None:
        return lat, lng, "provided_coordinates"
    key = name.strip().lower()
    if key in KNOWN_LOCATIONS:
        return KNOWN_LOCATIONS[key][0], KNOWN_LOCATIONS[key][1], "seeded_location_lookup"
    for k, coords in KNOWN_LOCATIONS.items():
        if k in key or key in k:
            return coords[0], coords[1], "seeded_location_lookup"
    # Default fallback near Nashik metro center if unknown label without coordinates
    return 19.9975, 73.7898, "default_nashik_fallback"


def calculate_range_metrics(
    battery_capacity_kwh: float,
    battery_percentage: float,
    consumption_kwh_per_100km: float,
) -> Dict[str, float]:
    """
    Transparent battery range formula:
    Estimated range (km) = (Available battery energy in kWh / Energy consumption in kWh per 100 km) * 100
    """
    available_energy = round((battery_capacity_kwh * battery_percentage) / 100.0, 2)
    estimated_range = round((available_energy / consumption_kwh_per_100km) * 100.0, 1)
    return {
        "available_energy_kwh": available_energy,
        "estimated_range_km": estimated_range,
    }


def _try_external_ors_route(
    orig: Tuple[float, float], dest: Tuple[float, float]
) -> Optional[Dict[str, Any]]:
    if not settings.OPENROUTESERVICE_API_KEY or settings.ROUTING_PROVIDER != "openrouteservice":
        return None
    try:
        url = "https://api.openrouteservice.org/v2/directions/driving-car"
        headers = {"Authorization": settings.OPENROUTESERVICE_API_KEY}
        params = {
            "start": f"{orig[1]},{orig[0]}",
            "end": f"{dest[1]},{dest[0]}",
        }
        with httpx.Client(timeout=6.0) as client:
            resp = client.get(url, headers=headers, params=params)
            if resp.status_code == 200:
                data = resp.json()
                feat = data["features"][0]
                summary = feat["properties"]["summary"]
                coords = [[c[1], c[0]] for c in feat["geometry"]["coordinates"]]
                return {
                    "distance_km": round(summary["distance"] / 1000.0, 1),
                    "duration_minutes": round(summary["duration"] / 60.0, 0),
                    "polyline": coords,
                    "routing_source": "external_openrouteservice",
                    "is_estimated_route": False,
                }
    except Exception:
        return None
    return None


def plan_ev_route(
    db: Session,
    origin_name: str,
    origin_lat: Optional[float],
    origin_lng: Optional[float],
    destination_name: str,
    destination_lat: Optional[float],
    destination_lng: Optional[float],
    vehicle: Vehicle,
    current_battery_pct: Optional[float],
    min_arrival_battery_pct: float,
) -> Dict[str, Any]:
    o_lat, o_lng, o_source = resolve_location(origin_name, origin_lat, origin_lng)
    d_lat, d_lng, d_source = resolve_location(destination_name, destination_lat, destination_lng)

    soc = current_battery_pct if current_battery_pct is not None else vehicle.battery_percentage
    ors_result = _try_external_ors_route((o_lat, o_lng), (d_lat, d_lng))

    if ors_result:
        distance_km = ors_result["distance_km"]
        duration_minutes = ors_result["duration_minutes"]
        polyline = ors_result["polyline"]
        routing_source = ors_result["routing_source"]
        is_estimated_route = False
        assumptions = "Road geometry & distance retrieved from configured OpenRouteService API."
    else:
        straight_km = haversine_km(o_lat, o_lng, d_lat, d_lng)
        # Road tortuosity factor for Indian highway corridors (~1.24x straight-line)
        distance_km = round(max(2.0, straight_km * 1.24), 1)
        avg_speed_kmh = 54.0 if distance_km > 40 else 34.0
        duration_minutes = round((distance_km / avg_speed_kmh) * 60.0)
        mid_lat = (o_lat + d_lat) / 2.0
        mid_lng = (o_lng + d_lng) / 2.0
        polyline = [[o_lat, o_lng], [mid_lat, mid_lng], [d_lat, d_lng]]
        routing_source = "seeded_corridor_estimator"
        is_estimated_route = True
        assumptions = (
            "Estimated route uses Haversine distance with a 1.24x highway tortuosity factor "
            "and average corridor speed (external routing API key not configured)."
        )

    range_info = calculate_range_metrics(
        vehicle.battery_capacity_kwh, soc, vehicle.energy_consumption_kwh_per_100km
    )
    energy_required_kwh = round((distance_km / 100.0) * vehicle.energy_consumption_kwh_per_100km, 2)
    remaining_energy_kwh = round(range_info["available_energy_kwh"] - energy_required_kwh, 2)
    estimated_arrival_pct = round((remaining_energy_kwh / vehicle.battery_capacity_kwh) * 100.0, 1)
    needs_charging_stop = estimated_arrival_pct < min_arrival_battery_pct

    # Find stations near the corridor segment
    stations = db.query(ChargingStation).options(joinedload(ChargingStation.chargers)).filter(
        ChargingStation.status == "active"
    ).all()

    suggested_stops: List[Dict[str, Any]] = []
    for st in stations:
        dist_from_origin = haversine_km(o_lat, o_lng, st.latitude, st.longitude)
        dist_to_dest = haversine_km(st.latitude, st.longitude, d_lat, d_lng)
        corridor_detour_km = round((dist_from_origin + dist_to_dest) - haversine_km(o_lat, o_lng, d_lat, d_lng), 1)
        if corridor_detour_km <= max(25.0, distance_km * 0.35):
            compatible = any(
                c.connector_type.lower() == vehicle.connector_type.lower() and c.status == "available"
                for c in st.chargers
            )
            available_cnt = sum(1 for c in st.chargers if c.status == "available")
            max_kw = max((c.max_power_kw for c in st.chargers), default=0.0)
            suggested_stops.append(
                {
                    "station_id": st.id,
                    "name": st.name,
                    "city": st.city,
                    "address": st.address,
                    "latitude": st.latitude,
                    "longitude": st.longitude,
                    "distance_from_origin_km": dist_from_origin,
                    "detour_km": max(0.0, corridor_detour_km),
                    "available_chargers": available_cnt,
                    "max_power_kw": max_kw,
                    "price_per_kwh": st.price_per_kwh,
                    "compatible_available": compatible,
                    "is_demo_data": st.is_demo_data,
                }
            )

    suggested_stops.sort(key=lambda s: (not s["compatible_available"], s["detour_km"], -s["max_power_kw"]))

    # If a stop is suggested and needed, include top stop in map polyline
    if needs_charging_stop and suggested_stops:
        top = suggested_stops[0]
        polyline = [[o_lat, o_lng], [top["latitude"], top["longitude"]], [d_lat, d_lng]]

    return {
        "origin": {"name": origin_name, "latitude": o_lat, "longitude": o_lng, "resolution": o_source},
        "destination": {"name": destination_name, "latitude": d_lat, "longitude": d_lng, "resolution": d_source},
        "vehicle": {
            "id": vehicle.id,
            "name": vehicle.name,
            "connector_type": vehicle.connector_type,
            "battery_capacity_kwh": vehicle.battery_capacity_kwh,
            "current_battery_pct": soc,
            "estimated_range_km": range_info["estimated_range_km"],
            "is_simulated_battery": True,
        },
        "estimated_distance_km": distance_km,
        "estimated_duration_minutes": duration_minutes,
        "estimated_energy_consumption_kwh": energy_required_kwh,
        "estimated_arrival_battery_pct": estimated_arrival_pct,
        "min_arrival_battery_pct": min_arrival_battery_pct,
        "charging_stop_required": needs_charging_stop,
        "suggested_stations": suggested_stops[:5],
        "polyline": polyline,
        "routing_source": routing_source,
        "is_estimated_route": is_estimated_route,
        "assumptions": assumptions,
    }
