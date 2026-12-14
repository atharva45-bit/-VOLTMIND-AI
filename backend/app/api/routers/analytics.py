from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.database.session import get_db
from app.models.user import User
from app.services.analytics_service import (
    export_sessions_csv,
    get_filtered_analytics,
    get_operator_overview,
)

router = APIRouter(prefix="/analytics", tags=["Analytics & Reports"])


@router.get("/overview")
def operator_overview(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    return get_operator_overview(db)


@router.get("/reports")
def analytics_reports(
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    station_id: Optional[int] = Query(default=None),
    fleet_id: Optional[int] = Query(default=None),
    connector_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    sd = datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=timezone.utc) if start_date else None
    ed = (
        datetime.strptime(end_date, "%Y-%m-%d").replace(tzinfo=timezone.utc) + timedelta(days=1)
        if end_date
        else None
    )
    return get_filtered_analytics(
        db=db,
        start_date=sd,
        end_date=ed,
        station_id=station_id,
        fleet_id=fleet_id,
        connector_type=connector_type if connector_type != "all" else None,
    )


@router.get("/export-csv")
def export_csv(
    station_id: Optional[int] = Query(default=None),
    fleet_id: Optional[int] = Query(default=None),
    connector_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "fleet_manager", "admin"])),
):
    csv_text = export_sessions_csv(
        db,
        station_id=station_id,
        fleet_id=fleet_id,
        connector_type=connector_type if connector_type != "all" else None,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="voltmind_charging_report.csv"'},
    )
