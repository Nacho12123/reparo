from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Role(str, Enum):
    reporter = "reporter"  # docente o funcionario que informa problemas
    technician = "technician"  # encargado de mantención
    admin = "admin"  # administración o dirección


class Category(str, Enum):
    electrico = "electrico"
    sanitario = "sanitario"
    mobiliario = "mobiliario"
    tecnologia = "tecnologia"
    estructura = "estructura"
    climatizacion = "climatizacion"
    seguridad = "seguridad"
    aseo = "aseo"
    otro = "otro"


class Priority(str, Enum):
    baja = "baja"
    media = "media"
    alta = "alta"
    critica = "critica"


class Status(str, Enum):
    abierta = "abierta"
    asignada = "asignada"
    en_progreso = "en_progreso"
    resuelta = "resuelta"
    cerrada = "cerrada"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[Role] = mapped_column(SAEnum(Role, native_enum=False), default=Role.reporter)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Location(Base):
    __tablename__ = "locations"

    id: Mapped[int] = mapped_column(primary_key=True)
    building: Mapped[str] = mapped_column(String(80))
    name: Mapped[str] = mapped_column(String(80))
    floor: Mapped[int] = mapped_column(default=1)


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(140))
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[Category] = mapped_column(SAEnum(Category, native_enum=False))
    priority: Mapped[Priority] = mapped_column(SAEnum(Priority, native_enum=False))
    status: Mapped[Status] = mapped_column(
        SAEnum(Status, native_enum=False), default=Status.abierta, index=True
    )
    ai_category: Mapped[Category | None] = mapped_column(SAEnum(Category, native_enum=False))
    ai_priority: Mapped[Priority | None] = mapped_column(SAEnum(Priority, native_enum=False))
    ai_confidence: Mapped[float | None] = mapped_column(Float)
    ai_source: Mapped[str | None] = mapped_column(String(20))
    photo_path: Mapped[str | None] = mapped_column(String(255))

    location_id: Mapped[int] = mapped_column(ForeignKey("locations.id"))
    reporter_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    assignee_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    location: Mapped[Location] = relationship(lazy="joined")
    reporter: Mapped[User] = relationship(foreign_keys=[reporter_id], lazy="joined")
    assignee: Mapped[User | None] = relationship(foreign_keys=[assignee_id], lazy="joined")
    events: Mapped[list["IncidentEvent"]] = relationship(
        back_populates="incident", order_by="IncidentEvent.created_at", cascade="all, delete-orphan"
    )


class IncidentEvent(Base):
    """Historial de cada incidencia: creación, cambios y comentarios."""

    __tablename__ = "incident_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    incident_id: Mapped[int] = mapped_column(ForeignKey("incidents.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    kind: Mapped[str] = mapped_column(String(20))  # created | update | comment
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    incident: Mapped[Incident] = relationship(back_populates="events")
    user: Mapped[User] = relationship(lazy="joined")
