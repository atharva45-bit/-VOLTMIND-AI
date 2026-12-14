from datetime import datetime, timedelta, timezone


def _login(client, email: str, password: str = "VoltMind@123") -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"


def test_register_login_and_rbac(client):
    # Register new EV user
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "test.driver@voltmind.ai",
            "full_name": "Test Driver",
            "phone": "+91-90000-00001",
            "password": "Password@123",
            "role_name": "ev_user",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"]["name"] == "ev_user"

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "email": "test.driver@voltmind.ai",
            "full_name": "Test Driver",
            "password": "Password@123",
            "role_name": "ev_user",
        },
    )
    assert dup.status_code == 409

    # Protected /auth/me works
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "test.driver@voltmind.ai"

    # Unauthenticated blocked
    unauth = client.get("/api/vehicles")
    assert unauth.status_code == 401

    # RBAC: ev_user cannot create charging stations or access operator analytics
    forbidden_station = client.post(
        "/api/stations",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Unauthorized Hub",
            "address": "Test Road",
            "city": "Nashik",
            "latitude": 19.99,
            "longitude": 73.78,
            "price_per_kwh": 16.0,
        },
    )
    assert forbidden_station.status_code == 403

    forbidden_analytics = client.get("/api/analytics/overview", headers={"Authorization": f"Bearer {token}"})
    assert forbidden_analytics.status_code == 403


def test_ev_user_full_workflow_and_conflict_prevention(client):
    token = _login(client, "aarav.ev@voltmind.ai")
    headers = {"Authorization": f"Bearer {token}"}

    # Add Vehicle
    v_res = client.post(
        "/api/vehicles",
        headers=headers,
        json={
            "name": "Test Kona EV",
            "manufacturer": "Hyundai",
            "model": "Kona Electric",
            "battery_capacity_kwh": 39.2,
            "battery_percentage": 80.0,
            "energy_consumption_kwh_per_100km": 14.0,
            "connector_type": "CCS2",
            "max_charging_speed_kw": 50.0,
            "registration_number": "MH-15-EV-9999",
            "is_active_vehicle": True,
        },
    )
    assert v_res.status_code == 201
    vehicle_id = v_res.json()["id"]
    # Verify transparent range formula: (39.2 * 0.80 / 14.0) * 100 = 224.0 km
    assert abs(v_res.json()["estimated_range_km"] - 224.0) < 0.2

    # Discover stations with filter
    st_res = client.get("/api/stations?city=Nashik&connector_type=CCS2&available_only=true")
    assert st_res.status_code == 200
    stations = st_res.json()
    assert len(stations) >= 1
    station = stations[0]
    avail_charger = next(c for c in station["chargers"] if c["status"] == "available")

    # Get AI weighted recommendations
    rec_res = client.post(
        "/api/recommendations",
        json={
            "latitude": 19.9975,
            "longitude": 73.7898,
            "connector_type": "CCS2",
            "energy_needed_kwh": 20.0,
            "top_k": 3,
        },
    )
    assert rec_res.status_code == 200
    recs = rec_res.json()["recommendations"]
    assert len(recs) == 3
    assert recs[0]["recommendation_score"] >= recs[1]["recommendation_score"]

    # Reserve a slot
    start = (datetime.now(timezone.utc) + timedelta(days=3)).replace(hour=14, minute=0, second=0, microsecond=0)
    end = start + timedelta(hours=1)
    book_res = client.post(
        "/api/reservations",
        headers=headers,
        json={
            "station_id": station["id"],
            "charger_id": avail_charger["id"],
            "vehicle_id": vehicle_id,
            "start_time": start.isoformat(),
            "end_time": end.isoformat(),
            "estimated_energy_kwh": 20.0,
        },
    )
    assert book_res.status_code == 201
    booking_id = book_res.json()["id"]

    # Overlapping slot must be rejected with 409 Conflict
    conflict_res = client.post(
        "/api/reservations",
        headers=headers,
        json={
            "station_id": station["id"],
            "charger_id": avail_charger["id"],
            "vehicle_id": vehicle_id,
            "start_time": (start + timedelta(minutes=20)).isoformat(),
            "end_time": (end + timedelta(minutes=20)).isoformat(),
        },
    )
    assert conflict_res.status_code == 409

    # Cancel booking
    cancel_res = client.post(
        f"/api/reservations/{booking_id}/cancel",
        headers=headers,
        json={"reason": "Pytest cleanup"},
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    # Route planner
    route_res = client.post(
        "/api/route-planning",
        json={
            "origin_name": "Nashik",
            "destination_name": "Mumbai",
            "vehicle_id": vehicle_id,
            "current_battery_pct": 55.0,
            "min_arrival_battery_pct": 20.0,
        },
    )
    assert route_res.status_code == 200
    assert route_res.json()["estimated_distance_km"] > 100

    # Charging history
    hist_res = client.get("/api/sessions", headers=headers)
    assert hist_res.status_code == 200
    assert hist_res.json()["summary"]["total_sessions"] >= 1


def test_operator_and_fleet_workflows(client):
    op_token = _login(client, "priya.operator@voltmind.ai")
    op_headers = {"Authorization": f"Bearer {op_token}"}

    # Create station
    st_res = client.post(
        "/api/stations",
        headers=op_headers,
        json={
            "name": "Trimbak Road Eco Hub",
            "address": "Near Trimbak Naka, Nashik",
            "city": "Nashik",
            "state": "Maharashtra",
            "latitude": 19.9921,
            "longitude": 73.7601,
            "price_per_kwh": 15.5,
        },
    )
    assert st_res.status_code == 201
    station_id = st_res.json()["id"]

    # Add charger
    ch_res = client.post(
        f"/api/chargers/station/{station_id}",
        headers=op_headers,
        json={
            "charger_code": "VM-TRM-01",
            "connector_type": "CCS2",
            "max_power_kw": 60.0,
            "price_per_kwh": 15.5,
            "status": "available",
        },
    )
    assert ch_res.status_code == 201
    charger_id = ch_res.json()["id"]

    # Update charger pricing & status
    upd = client.put(
        f"/api/chargers/{charger_id}",
        headers=op_headers,
        json={"price_per_kwh": 16.25, "status": "available"},
    )
    assert upd.status_code == 200
    assert upd.json()["price_per_kwh"] == 16.25

    # Simulate active charging session & complete it
    sim = client.post(
        "/api/sessions/simulate",
        headers=op_headers,
        json={
            "station_id": station_id,
            "charger_id": charger_id,
            "energy_consumed_kwh": 18.0,
            "duration_minutes": 30.0,
            "status": "active",
        },
    )
    assert sim.status_code == 201
    sess_id = sim.json()["id"]

    comp = client.post(
        f"/api/sessions/{sess_id}/complete",
        headers=op_headers,
        json={"energy_consumed_kwh": 20.0, "duration_minutes": 32.0},
    )
    assert comp.status_code == 200
    assert comp.json()["status"] == "completed"

    # Analytics & CSV export
    ov = client.get("/api/analytics/overview", headers=op_headers)
    assert ov.status_code == 200
    assert ov.json()["kpis"]["total_stations"] >= 10

    csv_res = client.get("/api/analytics/export-csv", headers=op_headers)
    assert csv_res.status_code == 200
    assert "session_code" in csv_res.text

    # Fleet manager flow
    fl_token = _login(client, "rohan.fleet@voltmind.ai")
    fl_headers = {"Authorization": f"Bearer {fl_token}"}
    fleets = client.get("/api/fleets", headers=fl_headers)
    assert fleets.status_code == 200
    assert len(fleets.json()) >= 2


def test_ai_ml_endpoints(client):
    op_token = _login(client, "priya.operator@voltmind.ai")
    op_headers = {"Authorization": f"Bearer {op_token}"}

    # Demand forecasting (XGBoost & Random Forest)
    fc_xgb = client.get("/api/ai/forecast?horizon_hours=24&model_type=xgboost")
    assert fc_xgb.status_code == 200
    body = fc_xgb.json()
    assert len(body["hourly_forecast"]) == 24
    assert "mae" in body["metrics"] and "rmse" in body["metrics"] and "r2" in body["metrics"]

    fc_rf = client.get("/api/ai/forecast?horizon_hours=24&model_type=random_forest")
    assert fc_rf.status_code == 200
    assert fc_rf.json()["model_key"] == "random_forest"

    # Anomaly detection (Isolation Forest)
    anom = client.post(
        "/api/ai/anomaly-detection",
        headers=op_headers,
        json={"contamination": 0.08, "rescan_database": True},
    )
    assert anom.status_code == 200
    assert anom.json()["anomalies_detected"] >= 1

    # Predictive maintenance
    maint = client.get("/api/ai/maintenance?recompute=true", headers=op_headers)
    assert maint.status_code == 200
    assert maint.json()["indicators_count"] >= 1

    # Battery range calculation
    rng = client.post(
        "/api/ai/battery-range",
        json={
            "battery_capacity_kwh": 50.0,
            "battery_percentage": 60.0,
            "energy_consumption_kwh_per_100km": 15.0,
            "trip_distance_km": 120.0,
        },
    )
    assert rng.status_code == 200
    assert rng.json()["available_energy_kwh"] == 30.0
    assert rng.json()["estimated_range_km"] == 200.0
    assert rng.json()["journey_feasible_without_stop"] is True

    # AI overview
    ov = client.get("/api/ai/overview")
    assert ov.status_code == 200
    assert len(ov.json()["models"]) == 4
