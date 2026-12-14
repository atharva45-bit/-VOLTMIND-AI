"""Weighted multi-criteria AI station recommendation engine."""
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.station import ChargingStation
from app.schemas.intelligence import RecommendationRequest
from app.services.geo_service import haversine_km


def recommend_stations(db: Session, req: RecommendationRequest) -> Dict[str, Any]:
    stations = (
        db.query(ChargingStation)
        .options(joinedload(ChargingStation.chargers))
        .filter(ChargingStation.status == "active")
        .all()
    )

    # Resolve weights (configurable in backend settings or overridden per request)
    raw_w = req.weights
    weights = {
        "availability": raw_w.availability if raw_w else settings.REC_WEIGHT_AVAILABILITY,
        "distance": raw_w.distance if raw_w else settings.REC_WEIGHT_DISTANCE,
        "price": raw_w.price if raw_w else settings.REC_WEIGHT_PRICE,
        "speed": raw_w.speed if raw_w else settings.REC_WEIGHT_SPEED,
        "compatibility": raw_w.compatibility if raw_w else settings.REC_WEIGHT_COMPATIBILITY,
    }
    total_w = sum(weights.values()) or 1.0
    norm_weights = {k: round(v / total_w, 4) for k, v in weights.items()}

    candidates = []
    for st in stations:
        chargers = st.chargers
        if not chargers:
            continue
        max_power = max(c.max_power_kw for c in chargers)
        if req.min_power_kw and max_power < req.min_power_kw:
            continue
        if req.max_price_per_kwh and st.price_per_kwh > req.max_price_per_kwh:
            continue

        distance_km = haversine_km(req.latitude, req.longitude, st.latitude, st.longitude)
        total_cnt = len(chargers)
        avail_cnt = sum(1 for c in chargers if c.status == "available")

        if req.connector_type:
            matching = [c for c in chargers if c.connector_type.lower() == req.connector_type.lower()]
            matching_avail = [c for c in matching if c.status == "available"]
            if matching_avail:
                compat_score = 1.0
                effective_power = max(c.max_power_kw for c in matching_avail)
            elif matching:
                compat_score = 0.55
                effective_power = max(c.max_power_kw for c in matching)
            else:
                compat_score = 0.0
                effective_power = max_power
        else:
            compat_score = 1.0 if avail_cnt > 0 else 0.5
            effective_power = max_power

        candidates.append(
            {
                "station": st,
                "distance_km": distance_km,
                "total_chargers": total_cnt,
                "available_chargers": avail_cnt,
                "availability_ratio": avail_cnt / total_cnt,
                "price": st.price_per_kwh,
                "effective_power_kw": effective_power,
                "compat_score": compat_score,
            }
        )

    if not candidates:
        return {
            "weights_used": norm_weights,
            "is_demo_data": True,
            "recommendations": [],
        }

    max_dist = max(c["distance_km"] for c in candidates) or 1.0
    min_dist = min(c["distance_km"] for c in candidates)
    max_price = max(c["price"] for c in candidates) or 1.0
    min_price = min(c["price"] for c in candidates)
    max_pwr = max(c["effective_power_kw"] for c in candidates) or 1.0
    min_pwr = min(c["effective_power_kw"] for c in candidates)

    scored = []
    for c in candidates:
        st: ChargingStation = c["station"]

        # Normalise each dimension to [0, 1]
        avail_norm = c["availability_ratio"]
        dist_norm = (
            1.0 if max_dist == min_dist else 1.0 - ((c["distance_km"] - min_dist) / (max_dist - min_dist))
        )
        price_norm = (
            1.0 if max_price == min_price else 1.0 - ((c["price"] - min_price) / (max_price - min_price))
        )
        speed_norm = (
            1.0 if max_pwr == min_pwr else (c["effective_power_kw"] - min_pwr) / (max_pwr - min_pwr)
        )
        compat_norm = c["compat_score"]

        final_score = (
            norm_weights["availability"] * avail_norm
            + norm_weights["distance"] * dist_norm
            + norm_weights["price"] * price_norm
            + norm_weights["speed"] * speed_norm
            + norm_weights["compatibility"] * compat_norm
        )

        # Build transparent explanations
        reasons: List[str] = []
        if c["available_chargers"] > 0:
            reasons.append(f"{c['available_chargers']} of {c['total_chargers']} chargers available now (demo)")
        else:
            reasons.append("Currently all bays occupied; included for proximity/specs")

        if dist_norm >= 0.7:
            reasons.append(f"Close to your location ({c['distance_km']} km)")
        if speed_norm >= 0.65:
            reasons.append(f"High-speed charging up to {c['effective_power_kw']:.0f} kW")
        if price_norm >= 0.65:
            reasons.append(f"Competitive tariff at ₹{c['price']:.2f}/kWh")
        if req.connector_type:
            if compat_norm == 1.0:
                reasons.append(f"Exact {req.connector_type} connector match ready")
            elif compat_norm == 0.0:
                reasons.append(f"No {req.connector_type} connector at this hub")

        # Estimated charging time (minutes) at 85% average charging curve efficiency
        est_minutes = round((req.energy_needed_kwh / max(7.0, c["effective_power_kw"] * 0.85)) * 60.0)
        est_cost = round(req.energy_needed_kwh * c["price"], 2)

        scored.append(
            {
                "station_id": st.id,
                "station_name": st.name,
                "address": st.address,
                "city": st.city,
                "latitude": st.latitude,
                "longitude": st.longitude,
                "distance_km": c["distance_km"],
                "price_per_kwh": c["price"],
                "available_chargers": c["available_chargers"],
                "total_chargers": c["total_chargers"],
                "max_power_kw": c["effective_power_kw"],
                "connector_types": sorted({ch.connector_type for ch in st.chargers}),
                "rating": st.rating,
                "estimated_charging_minutes": est_minutes,
                "estimated_cost_inr": est_cost,
                "recommendation_score": round(final_score * 100.0, 1),
                "component_scores": {
                    "availability": round(avail_norm * 100.0, 1),
                    "distance": round(dist_norm * 100.0, 1),
                    "price": round(price_norm * 100.0, 1),
                    "speed": round(speed_norm * 100.0, 1),
                    "compatibility": round(compat_norm * 100.0, 1),
                },
                "reasons": reasons,
                "is_demo_data": st.is_demo_data,
            }
        )

    scored.sort(key=lambda item: item["recommendation_score"], reverse=True)
    for rank_idx, item in enumerate(scored[: req.top_k], start=1):
        item["rank"] = rank_idx

    return {
        "weights_used": norm_weights,
        "is_demo_data": True,
        "recommendations": scored[: req.top_k],
    }
