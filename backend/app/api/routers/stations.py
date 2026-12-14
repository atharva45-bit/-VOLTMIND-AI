from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_roles
from app.database.session import get_db
from app.models.station import ChargingStation
from app.models.user import User
from app.schemas.station import StationCreate, StationOut, StationUpdate
from app.services.geo_service import haversine_km

router = APIRouter(prefix="/stations", tags=["Charging Stations"])


def serialize_station(
    st: ChargingStation,
    ref_lat: Optional[float] = None,
    ref_lng: Optional[float] = None,
) -> StationOut:
    chargers = st.chargers or []
    avail = sum(1 for c in chargers if c.status == "available")
    max_kw = max((c.max_power_kw for c in chargers), default=0.0)
    connectors = sorted({c.connector_type for c in chargers})
    dist = haversine_km(ref_lat, ref_lng, st.latitude, st.longitude) if (ref_lat is not None and ref_lng is not None) else None

    return StationOut(
        id=st.id,
        operator_id=st.operator_id,
        name=st.name,
        address=st.address,
        city=st.city,
        state=st.state,
        latitude=st.latitude,
        longitude=st.longitude,
        operating_hours=st.operating_hours,
        status=st.status,
        rating=st.rating,
        price_per_kwh=st.price_per_kwh,
        is_demo_data=st.is_demo_data,
        total_chargers=len(chargers),
        available_chargers=avail,
        max_speed_kw=max_kw,
        connector_types=connectors,
        distance_km=dist,
        chargers=chargers,
        created_at=st.created_at,
    )


@router.get("", response_model=List[StationOut])
def list_stations(
    search: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    connector_type: Optional[str] = Query(default=None),
    min_speed_kw: Optional[float] = Query(default=None, ge=0.0),
    max_price: Optional[float] = Query(default=None, gt=0.0),
    min_rating: Optional[float] = Query(default=None, ge=0.0, le=5.0),
    available_only: bool = Query(default=False),
    max_distance_km: Optional[float] = Query(default=None, gt=0.0),
    lat: Optional[float] = Query(default=19.9975),
    lng: Optional[float] = Query(default=73.7898),
    db: Session = Depends(get_db),
):
    stations = db.query(ChargingStation).options(joinedload(ChargingStation.chargers)).order_by(ChargingStation.id.asc()).all()
    results: List[StationOut] = []

    for st in stations:
        if search:
            q = search.strip().lower()
            if q not in st.name.lower() and q not in st.address.lower() and q not in st.city.lower():
                continue
        if city and city.strip().lower() != "all" and st.city.lower() != city.strip().lower():
            continue
        if max_price is not None and st.price_per_kwh > max_price:
            continue
        if min_rating is not None and st.rating < min_rating:
            continue

        item = serialize_station(st, lat, lng)
        if available_only and item.available_chargers == 0:
            continue
        if connector_type and connector_type.lower() != "all":
            if not any(c.lower() == connector_type.lower() for c in item.connector_types):
                continue
        if min_speed_kw is not None and item.max_speed_kw < min_speed_kw:
            continue
        if max_distance_km is not None and item.distance_km is not None and item.distance_km > max_distance_km:
            continue

        results.append(item)

    if lat is not None and lng is not None:
        results.sort(key=lambda s: s.distance_km if s.distance_km is not None else 9999.0)
    return results


@router.get("/{station_id}", response_model=StationOut)
def get_station(
    station_id: int,
    lat: Optional[float] = Query(default=19.9975),
    lng: Optional[float] = Query(default=73.7898),
    db: Session = Depends(get_db),
):
    st = (
        db.query(ChargingStation)
        .options(joinedload(ChargingStation.chargers))
        .filter(ChargingStation.id == station_id)
        .first()
    )
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charging station not found.")
    return serialize_station(st, lat, lng)


@router.post("", response_model=StationOut, status_code=201)
def create_station(
    payload: StationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["station_operator", "admin"])),
):
    st = ChargingStation(
        operator_id=current_user.id,
        name=payload.name.strip(),
        address=payload.address.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        operating_hours=payload.operating_hours.strip(),
        status=payload.status,
        rating=payload.rating,
        price_per_kwh=payload.price_per_kwh,
        is_demo_data=payload.is_demo_data,
    )
    db.add(st)
    db.commit()
    st = db.query(ChargingStation).options(joinedload(ChargingStation.chargers)).filter(ChargingStation.id == st.id).first()
    return serialize_station(st)


@router.put("/{station_id}", response_model=StationOut)
def update_station(
    station_id: int,
    payload: StationUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    st = db.query(ChargingStation).options(joinedload(ChargingStation.chargers)).filter(ChargingStation.id == station_id).first()
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charging station not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(st, field, value)
    db.commit()
    st = db.query(ChargingStation).options(joinedload(ChargingStation.chargers)).filter(ChargingStation.id == station_id).first()
    return serialize_station(st)


@router.delete("/{station_id}", status_code=204)
def delete_station(
    station_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["station_operator", "admin"])),
):
    st = db.query(ChargingStation).filter(ChargingStation.id == station_id).first()
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charging station not found.")
    db.delete(st)
    db.commit()
    return None
