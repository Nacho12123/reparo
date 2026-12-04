"""Datos de demostración: un liceo ficticio con usuarios, salas e incidencias."""

import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .classifier import classify_with_rules
from .models import Incident, IncidentEvent, Location, Role, Status, User
from .security import hash_password

DEMO_PASSWORD = "demo1234"

USERS = [
    ("Carolina Rojas", "admin@reparo.cl", Role.admin),
    ("Pedro Muñoz", "tecnico@reparo.cl", Role.technician),
    ("Jorge Soto", "tecnico2@reparo.cl", Role.technician),
    ("Andrea Fuentes", "docente@reparo.cl", Role.reporter),
    ("Felipe Contreras", "docente2@reparo.cl", Role.reporter),
]

LOCATIONS = [
    ("Pabellón A", "Sala 101", 1), ("Pabellón A", "Sala 102", 1), ("Pabellón A", "Sala 201", 2),
    ("Pabellón A", "Laboratorio de Computación", 2), ("Pabellón B", "Sala 103", 1),
    ("Pabellón B", "Biblioteca", 1), ("Pabellón B", "Baños segundo piso", 2),
    ("Gimnasio", "Camarines", 1), ("Gimnasio", "Cancha", 1), ("Patio", "Patio central", 1),
    ("Administración", "Sala de profesores", 1), ("Administración", "Comedor", 1),
]

REPORTS = [
    ("Ampolleta quemada", "La luz del fondo de la sala no enciende desde el lunes."),
    ("Enchufe con chispa", "Al conectar el notebook el enchufe hace chispa y huele a quemado."),
    ("Proyector no funciona", "El proyector no enciende y tenemos clases con presentación."),
    ("Silla rota", "Una silla tiene la pata suelta y un estudiante casi se cae."),
    ("Filtración en el techo", "Cuando llueve cae agua sobre los escritorios, hay una gotera grande."),
    ("Baño tapado", "El inodoro del baño de varones está tapado."),
    ("Vidrio roto en ventana", "La ventana del pasillo tiene un vidrio roto en la parte baja."),
    ("Calefactor no calienta", "La estufa de la sala no funciona y hace mucho frío en la mañana."),
    ("Extintor vencido", "El extintor del pasillo tiene la carga vencida."),
    ("Wifi muy lento", "El internet del laboratorio se corta a cada rato."),
    ("Pared rayada", "La pared del pasillo está rayada, es algo estético."),
    ("Puerta no cierra", "La puerta de la sala no cierra con llave."),
    ("Cables expuestos", "Hay cables expuestos en el tablero eléctrico junto a la escalera."),
    ("Llave del lavamanos goteando", "La llave del lavamanos queda goteando todo el día."),
    ("Basura acumulada", "Se acumula basura detrás del comedor y hay mal olor."),
    ("Mesa coja", "Una mesa de la biblioteca está coja."),
    ("Impresora sin tóner", "La impresora de la sala de profesores no imprime."),
    ("Humedad en muro", "Apareció humedad y hongos en el muro del rincón."),
]


def seed_demo(db: Session, rng: random.Random | None = None) -> bool:
    """Carga los datos solo si la base está vacía. Devuelve True si cargó algo."""
    if db.scalar(select(User.id).limit(1)) is not None:
        return False
    rng = rng or random.Random(42)
    now = datetime.now(timezone.utc)

    password = hash_password(DEMO_PASSWORD)
    users = [User(name=n, email=e, role=r, password_hash=password) for n, e, r in USERS]
    locations = [Location(building=b, name=n, floor=f) for b, n, f in LOCATIONS]
    db.add_all(users + locations)
    db.flush()

    reporters = [u for u in users if u.role is Role.reporter]
    techs = [u for u in users if u.role is Role.technician]
    admin = next(u for u in users if u.role is Role.admin)

    for i in range(36):
        title, description = REPORTS[i % len(REPORTS)]
        suggestion = classify_with_rules(title, description)
        created = now - timedelta(days=rng.uniform(0, 55), hours=rng.uniform(0, 8))
        age_days = (now - created).days
        roll = rng.random()
        if age_days > 10 and roll < 0.75 or roll < 0.25:
            status = rng.choice([Status.resuelta, Status.resuelta, Status.cerrada])
        else:
            status = rng.choice([Status.abierta, Status.asignada, Status.en_progreso])

        reporter = rng.choice(reporters)
        incident = Incident(
            title=title, description=description, category=suggestion.category, priority=suggestion.priority,
            ai_category=suggestion.category, ai_priority=suggestion.priority,
            ai_confidence=suggestion.confidence, ai_source=suggestion.source,
            location_id=rng.choice(locations).id, reporter_id=reporter.id,
            status=status, created_at=created, updated_at=created,
        )
        events = [IncidentEvent(user_id=reporter.id, kind="created", message="Reportó la incidencia", created_at=created)]
        if status is not Status.abierta:
            tech = rng.choice(techs)
            incident.assignee_id = tech.id
            assigned_at = created + timedelta(hours=rng.uniform(0.5, 12))
            events.append(IncidentEvent(user_id=admin.id, kind="update", message=f"Asignó a {tech.name} · Estado: Asignada", created_at=assigned_at))
            if status in (Status.resuelta, Status.cerrada):
                speed = {"critica": 6, "alta": 24, "media": 60, "baja": 120}[suggestion.priority.value]
                resolved_at = min(now, assigned_at + timedelta(hours=rng.uniform(0.3, 1.6) * speed))
                incident.resolved_at = resolved_at
                incident.updated_at = resolved_at
                events.append(IncidentEvent(user_id=tech.id, kind="update", message="Estado: Resuelta", created_at=resolved_at))
            elif status is Status.en_progreso:
                events.append(IncidentEvent(user_id=tech.id, kind="update", message="Estado: En progreso", created_at=assigned_at + timedelta(hours=1)))
        incident.events = events
        db.add(incident)

    db.commit()
    return True
