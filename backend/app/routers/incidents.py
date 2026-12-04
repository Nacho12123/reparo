import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..classifier import classify
from ..config import get_settings
from ..db import get_db
from ..models import Category, Incident, IncidentEvent, Location, Priority, Role, Status, User, utcnow
from ..schemas import (
    ClassifyIn,
    CommentIn,
    IncidentDetail,
    IncidentOut,
    IncidentPage,
    IncidentUpdate,
    Suggestion,
)
from ..security import get_current_user

router = APIRouter(prefix="/api", tags=["incidencias"])

LABELS = {
    "abierta": "Abierta", "asignada": "Asignada", "en_progreso": "En progreso",
    "resuelta": "Resuelta", "cerrada": "Cerrada",
}
# Firmas de archivo: no basta con confiar en la extensión o el content-type.
IMAGE_SIGNATURES = {b"\xff\xd8\xff": ".jpg", b"\x89PNG\r\n\x1a\n": ".png", b"RIFF": ".webp"}
TECH_ALLOWED_STATUS = {Status.en_progreso, Status.resuelta}


def to_out(incident: Incident, model=IncidentOut):
    data = model.model_validate(incident)
    if incident.photo_path:
        data.photo_url = f"/uploads/{incident.photo_path}"
    return data


def visible_query(user: User):
    query = select(Incident)
    if user.role is Role.reporter:
        query = query.where(Incident.reporter_id == user.id)
    elif user.role is Role.technician:
        query = query.where(or_(Incident.assignee_id == user.id, Incident.reporter_id == user.id))
    return query


def get_visible(db: Session, user: User, incident_id: int) -> Incident:
    incident = db.scalar(
        visible_query(user)
        .where(Incident.id == incident_id)
        .options(selectinload(Incident.events))
    )
    if incident is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Incidencia no encontrada")
    return incident


async def save_photo(photo: UploadFile) -> str:
    settings = get_settings()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    content = await photo.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, f"La foto supera {settings.max_upload_mb} MB")
    ext = next((e for sig, e in IMAGE_SIGNATURES.items() if content.startswith(sig)), None)
    if ext == ".webp" and content[8:12] != b"WEBP":
        ext = None
    if ext is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "La foto debe ser JPG, PNG o WEBP")
    name = f"{uuid.uuid4().hex}{ext}"
    folder = Path(settings.upload_dir)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / name).write_bytes(content)
    return name


@router.post("/classify", response_model=Suggestion)
def suggest(data: ClassifyIn, _: User = Depends(get_current_user)):
    """Sugerencia en vivo mientras la persona escribe el reporte."""
    return classify(data.title, data.description, get_settings())


@router.post("/incidents", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
async def create_incident(
    title: str = Form(min_length=3, max_length=140),
    description: str = Form(min_length=5, max_length=4000),
    location_id: int = Form(),
    category: Category | None = Form(default=None),
    priority: Priority | None = Form(default=None),
    photo: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if db.get(Location, location_id) is None:
        raise HTTPException(422, "La ubicación no existe")

    suggestion = classify(title, description, get_settings())
    photo_path = await save_photo(photo) if photo and photo.filename else None

    incident = Incident(
        title=title.strip(),
        description=description.strip(),
        location_id=location_id,
        reporter_id=user.id,
        # Quien reporta puede corregir la sugerencia; si no elige, se usa la de la IA.
        category=category or suggestion.category,
        priority=priority or suggestion.priority,
        ai_category=suggestion.category,
        ai_priority=suggestion.priority,
        ai_confidence=suggestion.confidence,
        ai_source=suggestion.source,
        photo_path=photo_path,
    )
    db.add(incident)
    db.flush()
    db.add(IncidentEvent(incident_id=incident.id, user_id=user.id, kind="created", message="Reportó la incidencia"))
    db.commit()
    db.refresh(incident)
    return to_out(incident)


@router.get("/incidents", response_model=IncidentPage)
def list_incidents(
    status_: Status | None = Query(default=None, alias="status"),
    category: Category | None = None,
    priority: Priority | None = None,
    location_id: int | None = None,
    building: str | None = Query(default=None, max_length=80),
    q: str | None = Query(default=None, max_length=100),
    only_open: bool = False,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = visible_query(user)
    if status_:
        query = query.where(Incident.status == status_)
    if only_open:
        query = query.where(Incident.status.not_in([Status.resuelta, Status.cerrada]))
    if category:
        query = query.where(Incident.category == category)
    if priority:
        query = query.where(Incident.priority == priority)
    if location_id:
        query = query.where(Incident.location_id == location_id)
    if building:
        query = query.where(Incident.location.has(Location.building == building))
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Incident.title.ilike(like), Incident.description.ilike(like)))

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    # Primero lo más urgente y luego lo más reciente.
    urgency = {Priority.critica: 0, Priority.alta: 1, Priority.media: 2, Priority.baja: 3}
    order = case(urgency, value=Incident.priority)
    rows = db.scalars(query.order_by(order, Incident.created_at.desc()).limit(limit).offset(offset)).unique().all()
    return IncidentPage(items=[to_out(i) for i in rows], total=total or 0)


@router.get("/incidents/{incident_id}", response_model=IncidentDetail)
def get_incident(incident_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return to_out(get_visible(db, user, incident_id), IncidentDetail)


@router.patch("/incidents/{incident_id}", response_model=IncidentDetail)
def update_incident(
    incident_id: int,
    data: IncidentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    incident = get_visible(db, user, incident_id)
    changes = data.model_dump(exclude_unset=True)

    if user.role is Role.reporter:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo mantención o administración pueden modificar")
    if user.role is Role.technician:
        if incident.assignee_id != user.id or set(changes) - {"status"}:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo puedes cambiar el estado de tus incidencias")
        if changes.get("status") not in TECH_ALLOWED_STATUS:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Puedes marcarla en progreso o resuelta")

    notes: list[str] = []

    if "assignee_id" in changes:
        new_id = changes["assignee_id"] or None
        if new_id is not None:
            tech = db.get(User, new_id)
            if tech is None or tech.role not in (Role.technician, Role.admin) or not tech.is_active:
                raise HTTPException(422, "El responsable debe ser de mantención")
            notes.append(f"Asignó a {tech.name}")
            if incident.status is Status.abierta and "status" not in changes:
                incident.status = Status.asignada
                notes.append("Estado: Asignada")
        else:
            notes.append("Quitó la asignación")
        incident.assignee_id = new_id

    if changes.get("priority") and changes["priority"] != incident.priority:
        incident.priority = changes["priority"]
        notes.append(f"Prioridad: {incident.priority.value.capitalize()}")
    if changes.get("category") and changes["category"] != incident.category:
        incident.category = changes["category"]
        notes.append(f"Categoría: {incident.category.value.capitalize()}")
    if changes.get("status") and changes["status"] != incident.status:
        incident.status = changes["status"]
        notes.append(f"Estado: {LABELS[incident.status.value]}")
        if incident.status in (Status.resuelta, Status.cerrada):
            incident.resolved_at = incident.resolved_at or utcnow()
        else:
            incident.resolved_at = None

    if notes:
        incident.updated_at = utcnow()
        db.add(IncidentEvent(incident_id=incident.id, user_id=user.id, kind="update", message=" · ".join(notes)))
        db.commit()
    db.expire_all()
    return to_out(get_visible(db, user, incident_id), IncidentDetail)


@router.post("/incidents/{incident_id}/comments", response_model=IncidentDetail, status_code=status.HTTP_201_CREATED)
def add_comment(
    incident_id: int,
    data: CommentIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    incident = get_visible(db, user, incident_id)
    db.add(IncidentEvent(incident_id=incident.id, user_id=user.id, kind="comment", message=data.message.strip()))
    incident.updated_at = utcnow()
    db.commit()
    db.expire_all()
    return to_out(get_visible(db, user, incident_id), IncidentDetail)
