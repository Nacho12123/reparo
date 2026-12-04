from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Category, Incident, Location, Priority, Role, Status, User
from ..schemas import BuildingItem, CountItem, Metrics, WeekItem
from ..security import require_roles

router = APIRouter(prefix="/api/metrics", tags=["métricas"])

OPEN = [Status.abierta, Status.asignada, Status.en_progreso]


def _aware(dt: datetime) -> datetime:
    # SQLite devuelve fechas sin zona horaria; las tratamos como UTC.
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _counts(db: Session, column, enum) -> list[CountItem]:
    rows = dict(db.execute(select(column, func.count()).group_by(column)).all())
    return [CountItem(key=e.value, count=rows.get(e, 0)) for e in enum]


@router.get("", response_model=Metrics)
def get_metrics(
    weeks: int = 8,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(Role.admin, Role.technician)),
):
    weeks = max(1, min(weeks, 26))
    now = datetime.now(timezone.utc)

    total = db.scalar(select(func.count(Incident.id))) or 0
    open_count = db.scalar(select(func.count(Incident.id)).where(Incident.status.in_(OPEN))) or 0
    critical_open = db.scalar(
        select(func.count(Incident.id)).where(Incident.status.in_(OPEN), Incident.priority == Priority.critica)
    ) or 0

    resolved = db.execute(
        select(Incident.created_at, Incident.resolved_at).where(Incident.resolved_at.is_not(None))
    ).all()
    durations = [(_aware(r) - _aware(c)).total_seconds() / 3600 for c, r in resolved]
    avg_hours = round(sum(durations) / len(durations), 1) if durations else None
    resolved_30 = sum(1 for _, r in resolved if _aware(r) >= now - timedelta(days=30))

    top = db.execute(
        select(Location.building, Location.name, func.count(Incident.id).label("n"))
        .join(Incident, Incident.location_id == Location.id)
        .group_by(Location.id, Location.building, Location.name)
        .order_by(func.count(Incident.id).desc())
        .limit(5)
    ).all()

    # Incidencias pendientes por edificio, para el plano del establecimiento.
    open_rows = db.execute(
        select(Location.building, Incident.priority, func.count(Incident.id))
        .join(Incident, Incident.location_id == Location.id)
        .where(Incident.status.in_(OPEN))
        .group_by(Location.building, Incident.priority)
    ).all()
    buildings: dict[str, BuildingItem] = {
        b: BuildingItem(building=b, open=0, critical=0) for b in db.scalars(select(Location.building).distinct())
    }
    for building, priority, count in open_rows:
        buildings[building].open += count
        if priority is Priority.critica:
            buildings[building].critical += count

    # Semanas de lunes a domingo, de la más antigua a la actual.
    monday = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    starts = [monday - timedelta(weeks=i) for i in range(weeks - 1, -1, -1)]
    since = starts[0]
    created_dates = [_aware(d) for d in db.scalars(select(Incident.created_at).where(Incident.created_at >= since))]
    resolved_dates = [_aware(r) for _, r in resolved if _aware(r) >= since]

    def bucket(dates: list[datetime], start: datetime) -> int:
        end = start + timedelta(weeks=1)
        return sum(1 for d in dates if start <= d < end)

    weekly = [
        WeekItem(week_start=s.date().isoformat(), created=bucket(created_dates, s), resolved=bucket(resolved_dates, s))
        for s in starts
    ]

    return Metrics(
        total=total,
        open=open_count,
        critical_open=critical_open,
        resolved_last_30d=resolved_30,
        avg_resolution_hours=avg_hours,
        by_status=_counts(db, Incident.status, Status),
        by_category=sorted(_counts(db, Incident.category, Category), key=lambda c: -c.count),
        by_priority=_counts(db, Incident.priority, Priority),
        top_locations=[CountItem(key=f"{b} · {n}", count=c) for b, n, c in top],
        buildings=sorted(buildings.values(), key=lambda b: b.building),
        weekly=weekly,
    )
