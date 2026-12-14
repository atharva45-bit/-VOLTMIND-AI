"""Idempotent database seed script for VoltMind AI demonstration environment."""
import csv
import math
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database.session import Base, SessionLocal, engine
from app.models import (
    AIPrediction,
    AnomalyRecord,
    Charger,
    ChargingSession,
    ChargingStation,
    Fleet,
    FleetVehicle,
    MaintenanceRecord,
    Notification,
    Reservation,
    Role,
    Transaction,
    User,
    Vehicle,
)

DATASET_DIR = Path(__file__).resolve().parents[2] / "datasets"


def seed_database(db: Session) -> None:
    """Populate database with demo roles, users, stations, chargers, vehicles, fleets, and historical sessions."""
    if db.query(Role).count() > 0 and db.query(User).count() > 0:
        return

    rng = random.Random(42)
    now = datetime.now(timezone.utc)

    # 1. Roles
    roles_data = [
        ("ev_user", "Individual electric vehicle owner"),
        ("station_operator", "Charging station operator"),
        ("fleet_manager", "Commercial EV fleet manager"),
        ("admin", "System administrator"),
    ]
    roles = {}
    for name, desc in roles_data:
        role = db.query(Role).filter(Role.name == name).first()
        if not role:
            role = Role(name=name, description=desc)
            db.add(role)
            db.flush()
        roles[name] = role

    # 2. Users (Demo credentials)
    demo_pw = hash_password("VoltMind@123")
    users_spec = [
        ("aarav.ev@voltmind.ai", "Aarav Deshmukh", "+91-98230-11201", "ev_user"),
        ("neha.ev@voltmind.ai", "Neha Kulkarni", "+91-98230-11202", "ev_user"),
        ("priya.operator@voltmind.ai", "Priya Joshi", "+91-98230-22101", "station_operator"),
        ("rohan.fleet@voltmind.ai", "Rohan Patil", "+91-98230-33101", "fleet_manager"),
        ("admin@voltmind.ai", "Vikram Shinde (Admin)", "+91-98230-00001", "admin"),
    ]
    users = {}
    for email, full_name, phone, role_name in users_spec:
        user = User(
            email=email,
            full_name=full_name,
            phone=phone,
            password_hash=demo_pw,
            role_id=roles[role_name].id,
            is_active=True,
        )
        db.add(user)
        db.flush()
        users[email] = user

    ev_user = users["aarav.ev@voltmind.ai"]
    ev_user_2 = users["neha.ev@voltmind.ai"]
    operator = users["priya.operator@voltmind.ai"]
    fleet_mgr = users["rohan.fleet@voltmind.ai"]

    # 3. Vehicles
    vehicles_spec = [
        (ev_user.id, "Daily Commuter Nexon", "Tata Motors", "Nexon EV Max", 40.5, 78.0, 14.5, "CCS2", 50.0, "MH-15-EV-4021", True),
        (ev_user.id, "Highway Tourer ZS", "MG Motor", "ZS EV Exclusive", 50.3, 62.0, 15.8, "CCS2", 76.0, "MH-15-EV-8890", False),
        (ev_user.id, "City Zip Tiago", "Tata Motors", "Tiago.ev LR", 24.0, 91.0, 11.8, "Type 2", 7.2, "MH-15-EV-1104", False),
        (ev_user_2.id, "Nashik Pulse Atto", "BYD", "Atto 3 Extended", 60.5, 54.0, 16.0, "CCS2", 88.0, "MH-15-EV-7742", True),
        # Fleet Vehicles
        (fleet_mgr.id, "Fleet Express 01", "Tata Motors", "Xpres-T EV", 26.0, 84.0, 13.5, "CCS2", 30.0, "MH-15-FL-1001", True),
        (fleet_mgr.id, "Fleet Express 02", "Tata Motors", "Xpres-T EV", 26.0, 31.0, 13.8, "CCS2", 30.0, "MH-15-FL-1002", False),
        (fleet_mgr.id, "Fleet Express 03", "Tata Motors", "Xpres-T EV", 26.0, 19.0, 14.1, "CCS2", 30.0, "MH-15-FL-1003", False),
        (fleet_mgr.id, "Logistics Van 01", "BYD", "e6 MPV", 71.7, 72.0, 17.5, "CCS2", 60.0, "MH-15-FL-2001", False),
        (fleet_mgr.id, "Logistics Van 02", "BYD", "e6 MPV", 71.7, 24.0, 17.8, "CCS2", 60.0, "MH-15-FL-2002", False),
        (fleet_mgr.id, "Logistics Van 03", "MG Motor", "ZS EV Fleet", 50.3, 66.0, 15.5, "CCS2", 76.0, "MH-15-FL-2003", False),
    ]
    vehicles = []
    for uid, name, mfg, model, cap, pct, cons, conn, spd, reg, active in vehicles_spec:
        v = Vehicle(
            user_id=uid,
            name=name,
            manufacturer=mfg,
            model=model,
            battery_capacity_kwh=cap,
            battery_percentage=pct,
            energy_consumption_kwh_per_100km=cons,
            connector_type=conn,
            max_charging_speed_kw=spd,
            registration_number=reg,
            is_active_vehicle=active,
        )
        db.add(v)
        db.flush()
        vehicles.append(v)

    # 4. Charging Stations (Nashik & Maharashtra corridors — Demo Data)
    stations_spec = [
        ("VoltMind Hub — College Road", "Plot 14, College Road, Near BYK Circle", "Nashik", "Maharashtra", 19.9993, 73.7634, "24/7", "active", 4.8, 16.5),
        ("Nashik Road Express SuperHub", "NH-60, Opposite Nashik Road Railway Station", "Nashik", "Maharashtra", 19.9532, 73.8415, "24/7", "active", 4.7, 17.0),
        ("Satpur MIDC Rapid Charge", "MIDC Industrial Estate, Sector B, Satpur", "Nashik", "Maharashtra", 20.0086, 73.7248, "06:00 - 23:00", "active", 4.5, 15.0),
        ("Gangapur Road Eco Station", "Near Someshwar Waterfall Rd, Gangapur", "Nashik", "Maharashtra", 20.0135, 73.7482, "24/7", "active", 4.6, 16.0),
        ("Panchavati Smart Plaza", "Agra Road, Near Ramkund Approach, Panchavati", "Nashik", "Maharashtra", 20.0112, 73.7945, "07:00 - 22:00", "active", 4.3, 14.5),
        ("Ambad Industrial EV Hub", "Mumbai-Agra Hwy, Ambad MIDC", "Nashik", "Maharashtra", 19.9612, 73.7429, "24/7", "active", 4.4, 15.5),
        ("Igatpuri Expressway Fast Hub", "NH-160 Kasara Ghat Top Plaza, Igatpuri", "Igatpuri", "Maharashtra", 19.6967, 73.5624, "24/7", "active", 4.7, 18.5),
        ("Sinnar Highway Plaza", "Nashik-Pune Hwy NH-60, Sinnar Bypass", "Sinnar", "Maharashtra", 19.8453, 73.9986, "24/7", "active", 4.4, 17.5),
        ("Pune Hinjewadi Tech Hub", "Phase 2 Rajiv Gandhi Infotech Park, Hinjewadi", "Pune", "Maharashtra", 18.5913, 73.7389, "24/7", "active", 4.9, 18.0),
        ("Mumbai BKC EV Terminal", "G Block, Bandra Kurla Complex", "Mumbai", "Maharashtra", 19.0653, 72.8682, "24/7", "active", 4.8, 19.5),
    ]
    stations = []
    chargers_by_station = {}
    all_chargers = []

    for idx, (name, addr, city, state, lat, lng, hrs, st_status, rating, price) in enumerate(stations_spec, start=1):
        st = ChargingStation(
            operator_id=operator.id,
            name=name,
            address=addr,
            city=city,
            state=state,
            latitude=lat,
            longitude=lng,
            operating_hours=hrs,
            status=st_status,
            rating=rating,
            price_per_kwh=price,
            is_demo_data=True,
        )
        db.add(st)
        db.flush()
        stations.append(st)
        chargers_by_station[st.id] = []

        charger_configs = [
            (f"VM-{idx:02d}-A", "CCS2", 120.0 if idx in (1, 2, 7, 9, 10) else 60.0, price, "available"),
            (f"VM-{idx:02d}-B", "CCS2", 60.0, price - 0.5, "occupied" if idx % 3 == 0 else "available"),
            (f"VM-{idx:02d}-C", "Type 2", 22.0, max(12.0, price - 3.5), "available"),
            (f"VM-{idx:02d}-D", "CHAdeMO", 50.0, price, "maintenance" if idx == 5 else "available"),
        ]
        for code, conn, pwr, c_price, c_status in charger_configs:
            ch = Charger(
                station_id=st.id,
                charger_code=code,
                connector_type=conn,
                max_power_kw=pwr,
                price_per_kwh=round(c_price, 2),
                status=c_status,
            )
            db.add(ch)
            db.flush()
            chargers_by_station[st.id].append(ch)
            all_chargers.append(ch)

    # 5. Fleets & Fleet Vehicles
    fleet_1 = Fleet(
        name="Nashik Metro Express Fleet",
        manager_id=fleet_mgr.id,
        description="Urban passenger EV shuttle fleet operating across College Rd, Satpur, and Nashik Road.",
        region="Nashik Metro",
        status="active",
    )
    fleet_2 = Fleet(
        name="Mumbai-Nashik EV Logistics",
        manager_id=fleet_mgr.id,
        description="Intercity zero-emission cargo & MPV corridor fleet via NH-160.",
        region="Nashik-Mumbai Corridor",
        status="active",
    )
    db.add_all([fleet_1, fleet_2])
    db.flush()

    fleet_assignments = [
        (fleet_1.id, vehicles[4].id, "Suresh More", "College Rd <-> Nashik Rd Station", "on_duty", 82.0),
        (fleet_1.id, vehicles[5].id, "Amit Pawar", "Satpur MIDC Loop", "charging", 74.5),
        (fleet_1.id, vehicles[6].id, "Kiran Jadhav", "Panchavati <-> Ambad Express", "idle", 58.0),
        (fleet_2.id, vehicles[7].id, "Deepak Gaikwad", "Ambad Hub -> Igatpuri -> BKC", "on_duty", 88.5),
        (fleet_2.id, vehicles[8].id, "Manoj Nikam", "Sinnar -> Pune Chakan Corridor", "maintenance", 44.0),
        (fleet_2.id, vehicles[9].id, "Prashant Bhosale", "Nashik -> Igatpuri Shuttle", "on_duty", 79.0),
    ]
    for fid, vid, driver, route, op_status, util in fleet_assignments:
        db.add(
            FleetVehicle(
                fleet_id=fid,
                vehicle_id=vid,
                driver_name=driver,
                assigned_route=route,
                operational_status=op_status,
                utilization_pct=util,
            )
        )

    # 6. Reservations
    base_tomorrow = (now + timedelta(days=1)).replace(hour=10, minute=0, second=0, microsecond=0)
    reservations_spec = [
        ("RES-VM-1001", ev_user.id, stations[0].id, chargers_by_station[stations[0].id][0].id, vehicles[0].id, base_tomorrow, base_tomorrow + timedelta(hours=1), 412.5, "confirmed", None),
        ("RES-VM-1002", ev_user.id, stations[1].id, chargers_by_station[stations[1].id][1].id, vehicles[1].id, base_tomorrow + timedelta(days=1, hours=4), base_tomorrow + timedelta(days=1, hours=5), 520.0, "pending", None),
        ("RES-VM-1003", ev_user_2.id, stations[3].id, chargers_by_station[stations[3].id][0].id, vehicles[3].id, base_tomorrow + timedelta(hours=2), base_tomorrow + timedelta(hours=3), 480.0, "pending", None),
        ("RES-VM-1004", ev_user.id, stations[2].id, chargers_by_station[stations[2].id][0].id, vehicles[0].id, now - timedelta(days=3, hours=4), now - timedelta(days=3, hours=3), 390.0, "completed", None),
        ("RES-VM-1005", ev_user.id, stations[4].id, chargers_by_station[stations[4].id][2].id, vehicles[2].id, now - timedelta(days=6, hours=2), now - timedelta(days=6, hours=1), 165.0, "cancelled", "Schedule changed by driver"),
    ]
    created_reservations = []
    for code, uid, sid, cid, vid, st_t, en_t, cost, r_status, reason in reservations_spec:
        res = Reservation(
            booking_code=code,
            user_id=uid,
            station_id=sid,
            charger_id=cid,
            vehicle_id=vid,
            start_time=st_t,
            end_time=en_t,
            estimated_cost=cost,
            status=r_status,
            cancellation_reason=reason,
        )
        db.add(res)
        db.flush()
        created_reservations.append(res)

    # 7. Historical Charging Sessions (200 sessions over past 30 days + 2 active simulated sessions)
    csv_path = DATASET_DIR / "historical_charging_sessions.csv"
    csv_rows = []
    sessions = []

    for i in range(200):
        day_offset = rng.randint(0, 29)
        # Bimodal EV charging peaks (morning 8-11 & evening 17-21)
        hour_bucket = rng.choices(
            population=list(range(24)),
            weights=[2, 1, 1, 1, 1, 2, 4, 6, 9, 10, 9, 7, 6, 6, 7, 8, 9, 12, 14, 13, 10, 7, 4, 3],
            k=1,
        )[0]
        start_t = (now - timedelta(days=day_offset)).replace(
            hour=hour_bucket,
            minute=rng.randint(0, 55),
            second=0,
            microsecond=0,
        )

        st = rng.choices(stations, weights=[16, 14, 11, 10, 7, 9, 11, 8, 7, 7], k=1)[0]
        ch = rng.choice(chargers_by_station[st.id])

        if i < 45:
            uid = ev_user.id
            vid = vehicles[i % 3].id
            fid = None
        elif i < 110:
            uid = fleet_mgr.id
            f_idx = rng.randint(4, 9)
            vid = vehicles[f_idx].id
            fid = fleet_1.id if f_idx <= 6 else fleet_2.id
        else:
            uid = ev_user_2.id
            vid = vehicles[3].id
            fid = None

        # Inject 8 realistic anomalous patterns so IsolationForest identifies real anomalies
        is_injected_anomaly = i in {12, 37, 64, 91, 118, 143, 169, 188}
        if is_injected_anomaly:
            if i % 2 == 0:
                # Very long stall / trickle anomaly: high duration, very low energy
                duration_min = round(rng.uniform(195.0, 290.0), 1)
                energy_kwh = round(rng.uniform(2.5, 6.2), 2)
                avg_power = round(energy_kwh / (duration_min / 60.0), 2)
                total_cost = round(energy_kwh * ch.price_per_kwh + 140.0, 2)
            else:
                # Unusual power draw / billing spike
                duration_min = round(rng.uniform(14.0, 22.0), 1)
                energy_kwh = round(rng.uniform(62.0, 88.0), 2)
                avg_power = round(energy_kwh / (duration_min / 60.0), 2)
                total_cost = round(energy_kwh * ch.price_per_kwh * 1.45, 2)
        else:
            effective_power = min(ch.max_power_kw, rng.uniform(0.55, 0.88) * ch.max_power_kw)
            duration_min = round(rng.uniform(22.0, 85.0), 1)
            energy_kwh = round(effective_power * (duration_min / 60.0) * rng.uniform(0.65, 0.95), 2)
            energy_kwh = max(6.0, min(energy_kwh, 72.0))
            avg_power = round(energy_kwh / (duration_min / 60.0), 2)
            total_cost = round(energy_kwh * ch.price_per_kwh, 2)

        end_t = start_t + timedelta(minutes=duration_min)
        sess = ChargingSession(
            session_code=f"SES-VM-{2000 + i}",
            user_id=uid,
            station_id=st.id,
            charger_id=ch.id,
            vehicle_id=vid,
            fleet_id=fid,
            reservation_id=created_reservations[3].id if i == 5 else None,
            start_time=start_t,
            end_time=end_t,
            energy_consumed_kwh=energy_kwh,
            duration_minutes=duration_min,
            avg_power_kw=avg_power,
            total_cost=total_cost,
            status="completed",
            is_simulated=True,
        )
        db.add(sess)
        sessions.append(sess)

        csv_rows.append(
            {
                "session_code": sess.session_code,
                "station_id": st.id,
                "station_name": st.name,
                "city": st.city,
                "charger_id": ch.id,
                "connector_type": ch.connector_type,
                "max_power_kw": ch.max_power_kw,
                "start_time": start_t.isoformat(),
                "hour_of_day": start_t.hour,
                "day_of_week": start_t.weekday(),
                "month": start_t.month,
                "duration_minutes": duration_min,
                "energy_consumed_kwh": energy_kwh,
                "avg_power_kw": avg_power,
                "total_cost": total_cost,
            }
        )

    # Active simulated charging sessions for operator monitoring
    active_sess_1 = ChargingSession(
        session_code="SES-VM-LIVE-01",
        user_id=fleet_mgr.id,
        station_id=stations[2].id,
        charger_id=chargers_by_station[stations[2].id][1].id,
        vehicle_id=vehicles[5].id,
        fleet_id=fleet_1.id,
        start_time=now - timedelta(minutes=24),
        end_time=None,
        energy_consumed_kwh=14.8,
        duration_minutes=24.0,
        avg_power_kw=37.0,
        total_cost=222.0,
        status="active",
        is_simulated=True,
    )
    active_sess_2 = ChargingSession(
        session_code="SES-VM-LIVE-02",
        user_id=ev_user_2.id,
        station_id=stations[5].id,
        charger_id=chargers_by_station[stations[5].id][1].id,
        vehicle_id=vehicles[3].id,
        start_time=now - timedelta(minutes=15),
        end_time=None,
        energy_consumed_kwh=11.4,
        duration_minutes=15.0,
        avg_power_kw=45.6,
        total_cost=176.7,
        status="active",
        is_simulated=True,
    )
    db.add_all([active_sess_1, active_sess_2])
    db.flush()

    # Write CSV dataset (skip cleanly if running on a read-only serverless filesystem)
    try:
        DATASET_DIR.mkdir(parents=True, exist_ok=True)
        with open(csv_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(csv_rows[0].keys()))
            writer.writeheader()
            writer.writerows(csv_rows)
    except OSError:
        pass

    # 8. Demo Billing Ledger Records (marked explicitly as simulated demo records, NOT real payment gateway)
    for idx, sess in enumerate(sessions[:25], start=1):
        db.add(
            Transaction(
                reference_code=f"LEDGER-VM-{3000 + idx}",
                user_id=sess.user_id,
                session_id=sess.id,
                amount=sess.total_cost,
                currency="INR",
                payment_status="demo_ledger_recorded",
                description=f"Simulated charging ledger entry for {sess.session_code}",
            )
        )

    # 9. Notifications
    db.add_all(
        [
            Notification(
                user_id=ev_user.id,
                title="Upcoming Reservation Confirmed",
                message="Your CCS2 slot at VoltMind Hub — College Road is confirmed for tomorrow at 10:00.",
                category="reservation",
                is_read=False,
            ),
            Notification(
                user_id=operator.id,
                title="Predictive Maintenance Indicator",
                message="Charger VM-05-D at Panchavati Smart Plaza flagged for elevated duration-to-energy ratio.",
                category="maintenance",
                is_read=False,
            ),
            Notification(
                user_id=fleet_mgr.id,
                title="Low Fleet SoC Alert",
                message="Fleet Express 03 (MH-15-FL-1003) is at 19% simulated battery. Recommend Satpur MIDC charge.",
                category="system",
                is_read=False,
            ),
        ]
    )

    db.commit()


def run_seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print("VoltMind AI database seeded successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
