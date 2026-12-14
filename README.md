# VoltMind AI

**Intelligent Charging. Smarter Mobility.**

VoltMind AI is a full-stack EV charging intelligence, predictive analytics, and fleet management platform connecting EV drivers, charging station operators, and commercial fleet managers on a unified Python FastAPI + React + PostgreSQL + Machine Learning architecture.

---

## Key Features

### Public Website
- **Landing Page:** Hero topology visual, 3-pillar architecture overview, 3-step onboarding workflow, AI capabilities showcase, and live backend-driven 24-hour XGBoost demand forecast preview.
- **Public Station Explorer:** Interactive OpenStreetMap + Leaflet discovery map with list/map toggle, multi-criteria filters, and weighted AI recommendations.

### Authentication & Role-Based Access Control
- JWT bearer token authentication (`PyJWT`) and `bcrypt` password hashing.
- Protected frontend routes and server-side RBAC enforcement for 4 roles:
  - `ev_user`
  - `station_operator`
  - `fleet_manager`
  - `admin`

### EV User Portal
- **Overview:** Active EV summary, simulated state-of-charge, estimated range, upcoming bookings, recent sessions, and personalized AI station recommendations.
- **Find Chargers & Smart Reservations:** Interactive map, charger bay selection, booked-window lookup, and server-side transactional double-booking prevention.
- **AI Station Recommendation Engine:** Configurable multi-factor weighted scoring (`availability`, `distance`, `price`, `speed`, `compatibility`) with normalized scores and transparent explanations.
- **Smart Route & Charging Planner:** Estimates distance, energy requirement, arrival battery %, charging stop necessity, and corridor hubs (configurable OpenRouteService integration + built-in corridor fallback).
- **My Vehicles:** Full CRUD for EV profiles and active vehicle switching.
- **Battery Insights & Charging History:** Transparent range calculation `(Available Energy kWh / kWh per 100 km) × 100`, trip feasibility estimator, and Plotly session trends.

### Operator, Fleet & AI Intelligence Portal
- **Operator Overview:** 8 operational KPIs, 14-day revenue & energy trends, station utilization, recent bookings, and charger status.
- **Station & Charger Management:** Full CRUD for stations, charging points, connector types, pricing, hours, and bay statuses.
- **Reservation & Simulated Session Monitoring:** Confirm/cancel bookings with recorded reasons, start and complete simulated charging sessions.
- **Fleet Management:** Manage commercial fleets, vehicle assignments, driver/route tracking, low-SoC alerts (`<=30%`), and fleet analytics.
- **AI & Predictive Analytics:**
  - **Demand Forecasting:** `XGBRegressor` and `RandomForestRegressor` trained on hourly station patterns with MAE, RMSE, and R² metrics.
  - **Anomaly Detection:** Scikit-learn `IsolationForest` scanning session duration, power, energy, and tariff ratios with severity and investigation guidance.
  - **Predictive Maintenance:** Multi-signal charger health scoring (`0–100`) and inspection priorities.
- **Analytics & Reports:** Interactive Plotly visualizations with date, station, fleet, and connector filters plus **CSV export**.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Python 3.10+, FastAPI, Pydantic v2 |
| Database & ORM | PostgreSQL 16 (SQLite supported for standalone local evaluation), SQLAlchemy 2.0, Alembic |
| Authentication | JWT (`PyJWT`), `bcrypt` |
| Data & ML | Pandas, NumPy, Scikit-learn (`RandomForestRegressor`, `IsolationForest`), XGBoost (`XGBRegressor`), Joblib |
| Visualizations & Maps | Plotly (`plotly.js-dist-min`), Leaflet + OpenStreetMap |
| Deployment | Docker, Docker Compose, Nginx |

---

## Project Structure

```text
voltmind-ai/
├── backend/
│   ├── alembic/                 # Database migrations
│   ├── app/
│   │   ├── api/routers/         # Modular FastAPI routers (/api/*)
│   │   ├── core/                # Settings, JWT/bcrypt security, exception handlers
│   │   ├── database/            # SQLAlchemy engine, session, idempotent seed script
│   │   ├── ml/                  # XGBoost/RF forecasting, IsolationForest, maintenance
│   │   ├── models/              # 14 normalized SQLAlchemy models
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── services/            # Geo routing, weighted recommender, reservations, analytics
│   │   └── main.py              # FastAPI app entrypoint & lifespan bootstrap
│   ├── datasets/                # Historical/simulated CSV datasets
│   ├── notebooks/               # ML training walkthrough notebook
│   ├── tests/                   # Pytest API & ML integration suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/          # UI primitives, PlotlyChart, StationMap
│   │   ├── context/             # AuthContext, ToastContext
│   │   ├── layouts/             # PublicLayout, DashboardLayout
│   │   ├── pages/               # Public, EV Portal, Operator/Fleet/AI pages
│   │   ├── routes/              # Role-protected route guard
│   │   ├── services/            # Axios client & error extractor
│   │   ├── types/               # TypeScript domain interfaces
│   │   └── test/                # Vitest component tests
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── .env.example
└── BUILD_STATUS.md
```

---

## Demo Credentials

All seeded demo accounts use password: **`VoltMind@123`**

| Role | Email | Portal Access |
|---|---|---|
| EV User | `aarav.ev@voltmind.ai` | `/ev` (Overview, Map, Route Planner, Vehicles, Reservations, History, Battery) |
| Station Operator | `priya.operator@voltmind.ai` | `/operator` (Stations, Chargers, Bookings, Sessions, Analytics, AI Console) |
| Fleet Manager | `rohan.fleet@voltmind.ai` | `/operator/fleets` (Fleets, Vehicles, Analytics, AI Console) |
| Administrator | `admin@voltmind.ai` | Full access to both `/ev` and `/operator` portals |

---

## Local Setup & Startup

### 1. Environment Variables
Copy `.env.example` to `.env` and adjust as needed.
- For **PostgreSQL**, set `DATABASE_URL=postgresql+psycopg2://voltmind:voltmind_pass@localhost:5432/voltmind_db`.
- For **standalone local testing without PostgreSQL**, `DATABASE_URL=sqlite:///./voltmind.db` works out of the box.

### 2. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt

# Run migrations and seed demo data
alembic upgrade head
python -m app.database.seed

# Start FastAPI server
uvicorn app.main:app --reload --port 8000
```
- Swagger / OpenAPI docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

### 3. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
- Frontend URL: `http://localhost:5173`

### 4. Docker Compose Deployment (PostgreSQL + Backend + Frontend)
```bash
docker compose up --build
```

---

## Running Tests

### Backend (`pytest`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (`vitest` & `vite build`)
```powershell
cd frontend
npm test
npm run build
```

---

## Scope & Honest Simulation Notice

### Implemented in Current Version
- Full relational schema (14 entities), Alembic migrations, and idempotent seed datasets (Nashik & Maharashtra corridor).
- JWT authentication, bcrypt hashing, and backend + frontend RBAC across 4 roles.
- Complete EV User, Operator, and Fleet Management workflows with PostgreSQL/SQLite persistence and transactional reservation conflict checks.
- Genuine Python ML models (`XGBRegressor`, `RandomForestRegressor`, `IsolationForest`) exposed via FastAPI and visualized with Plotly.

### Designated Future Scope (Not Simulated as Real Hardware)
- **Live OCPP / IoT charger telemetry:** Charger availability and active sessions are software-simulated.
- **Physical Vehicle BMS Integration:** Vehicle battery percentage (SoC) values are simulated inputs.
- **Payment Gateway Processing:** Reservations and sessions record simulated demo billing ledger entries; no live payment gateway is charged.
- **Mandatory External Routing API:** Configurable via `OPENROUTESERVICE_API_KEY`; falls back cleanly to VoltMind's Haversine corridor estimator when unset.
