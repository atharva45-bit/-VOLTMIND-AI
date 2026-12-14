from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import (
    analytics,
    auth,
    chargers,
    fleets,
    intelligence,
    reservations,
    sessions,
    stations,
    users,
    vehicles,
)
from app.core.config import settings
from app.core.exceptions import configure_logging, register_exception_handlers
from app.database.seed import seed_database
from app.database.session import Base, SessionLocal, engine
from app.ml.intelligence_overview import get_ai_intelligence_overview

configure_logging()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        get_ai_intelligence_overview(db, refresh_models=False)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "AI-Powered Electric Vehicle Charging Intelligence, Predictive Analytics "
        "& Fleet Management Ecosystem API."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

api_prefix = "/api"
app.include_router(auth.router, prefix=api_prefix)
app.include_router(users.router, prefix=api_prefix)
app.include_router(vehicles.router, prefix=api_prefix)
app.include_router(stations.router, prefix=api_prefix)
app.include_router(chargers.router, prefix=api_prefix)
app.include_router(reservations.router, prefix=api_prefix)
app.include_router(sessions.router, prefix=api_prefix)
app.include_router(fleets.router, prefix=api_prefix)
app.include_router(analytics.router, prefix=api_prefix)
app.include_router(intelligence.router, prefix=api_prefix)


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
    }
