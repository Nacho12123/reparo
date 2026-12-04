from conftest import report


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_login_and_me(client, doc):
    assert client.get("/api/auth/me", headers=doc).json()["role"] == "reporter"


def test_wrong_password(client):
    r = client.post("/api/auth/login", json={"email": "doc@test.cl", "password": "mala"})
    assert r.status_code == 401


def test_requires_token(client):
    assert client.get("/api/incidents").status_code == 401
    assert client.get("/api/incidents", headers={"Authorization": "Bearer basura"}).status_code == 401


def test_report_is_classified_automatically(client, doc):
    incident = report(client, doc)
    assert incident["category"] == "electrico"
    assert incident["priority"] == "critica"
    assert incident["status"] == "abierta"
    assert incident["ai_source"] == "reglas"


def test_reporter_can_override_suggestion(client, doc):
    incident = report(client, doc, title="Silla", description="Silla con pata suelta", category="mobiliario", priority="baja")
    assert (incident["category"], incident["priority"]) == ("mobiliario", "baja")
    assert incident["ai_priority"] == "alta"


def test_unknown_location(client, doc):
    r = client.post("/api/incidents", headers=doc, data={"title": "Luz", "description": "No enciende", "location_id": "99"})
    assert r.status_code == 422


def test_photo_upload_validates_content(client, doc):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 100
    ok = report(client, doc, files={"photo": ("foto.png", png, "image/png")})
    assert ok["photo_url"].startswith("/uploads/") and ok["photo_url"].endswith(".png")
    assert client.get(ok["photo_url"]).status_code == 200

    fake = client.post(
        "/api/incidents",
        headers=doc,
        data={"title": "Luz", "description": "No enciende", "location_id": "1"},
        files={"photo": ("virus.png", b"MZ ejecutable", "image/png")},
    )
    assert fake.status_code == 415


def test_reporters_only_see_their_own(client, doc, doc2, admin):
    report(client, doc)
    report(client, doc2, title="Baño tapado", description="Inodoro tapado")
    assert client.get("/api/incidents", headers=doc).json()["total"] == 1
    assert client.get("/api/incidents", headers=admin).json()["total"] == 2
    other_id = client.get("/api/incidents", headers=doc2).json()["items"][0]["id"]
    assert client.get(f"/api/incidents/{other_id}", headers=doc).status_code == 404


def test_full_workflow(client, doc, admin, tech):
    incident = report(client, doc)
    iid = incident["id"]

    # El docente no puede modificar.
    assert client.patch(f"/api/incidents/{iid}", headers=doc, json={"status": "cerrada"}).status_code == 403

    # Administración asigna: el estado pasa a "asignada".
    r = client.patch(f"/api/incidents/{iid}", headers=admin, json={"assignee_id": 2})
    assert r.status_code == 200
    assert r.json()["status"] == "asignada" and r.json()["assignee"]["name"] == "Técnico"

    # El técnico la ve, la toma y la resuelve.
    assert client.get("/api/incidents", headers=tech).json()["total"] == 1
    assert client.patch(f"/api/incidents/{iid}", headers=tech, json={"status": "en_progreso"}).status_code == 200
    assert client.patch(f"/api/incidents/{iid}", headers=tech, json={"priority": "baja"}).status_code == 403
    done = client.patch(f"/api/incidents/{iid}", headers=tech, json={"status": "resuelta"}).json()
    assert done["status"] == "resuelta" and done["resolved_at"] is not None

    # Comentario y historial completo.
    detail = client.post(f"/api/incidents/{iid}/comments", headers=doc, json={"message": "¡Gracias!"}).json()
    kinds = [e["kind"] for e in detail["events"]]
    assert kinds == ["created", "update", "update", "update", "comment"]


def test_technician_cannot_touch_others(client, doc, admin, tech2):
    iid = report(client, doc)["id"]
    client.patch(f"/api/incidents/{iid}", headers=admin, json={"assignee_id": 2})
    assert client.patch(f"/api/incidents/{iid}", headers=tech2, json={"status": "resuelta"}).status_code == 404


def test_assignee_must_be_maintenance(client, doc, admin):
    iid = report(client, doc)["id"]
    assert client.patch(f"/api/incidents/{iid}", headers=admin, json={"assignee_id": 4}).status_code == 422


def test_list_is_sorted_by_urgency_and_filters(client, doc, admin):
    report(client, doc, title="Pared rayada", description="Algo estético")
    report(client, doc)
    items = client.get("/api/incidents", headers=admin).json()["items"]
    assert [i["priority"] for i in items] == ["critica", "baja"]
    assert client.get("/api/incidents?category=electrico", headers=admin).json()["total"] == 1
    assert client.get("/api/incidents?q=rayada", headers=admin).json()["total"] == 1
    assert client.get("/api/incidents?building=Pabellón A", headers=admin).json()["total"] == 2
    assert client.get("/api/incidents?building=Gimnasio", headers=admin).json()["total"] == 0


def test_classify_preview(client, doc):
    r = client.post("/api/classify", headers=doc, json={"title": "Wifi lento", "description": "Se corta internet"})
    assert r.json()["category"] == "tecnologia"


def test_metrics(client, doc, admin, tech):
    iid = report(client, doc)["id"]
    report(client, doc, title="Baño tapado", description="Inodoro tapado")
    client.patch(f"/api/incidents/{iid}", headers=admin, json={"assignee_id": 2, "status": "resuelta"})

    assert client.get("/api/metrics", headers=doc).status_code == 403
    m = client.get("/api/metrics", headers=admin).json()
    assert m["total"] == 2 and m["open"] == 1 and m["resolved_last_30d"] == 1
    assert m["avg_resolution_hours"] is not None
    assert sum(w["created"] for w in m["weekly"]) == 2
    assert m["top_locations"][0] == {"key": "Pabellón A · Sala 101", "count": 2}
    assert m["buildings"] == [{"building": "Pabellón A", "open": 1, "critical": 0}]


def test_admin_manages_users_and_locations(client, admin, doc):
    new = {"name": "Nuevo", "email": "nuevo@test.cl", "password": "12345678", "role": "technician"}
    assert client.post("/api/users", headers=doc, json=new).status_code == 403
    assert client.post("/api/users", headers=admin, json=new).status_code == 201
    assert client.post("/api/users", headers=admin, json=new).status_code == 409
    techs = client.get("/api/users?role=technician", headers=admin).json()
    assert len(techs) == 3

    loc = client.post("/api/locations", headers=admin, json={"building": "Gimnasio", "name": "Cancha"})
    assert loc.status_code == 201
    assert len(client.get("/api/locations", headers=doc).json()) == 2


def test_seed_loads_demo_data_once():
    import random

    from app.db import Base, SessionLocal, engine
    from app.seed import seed_demo

    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        assert seed_demo(db, random.Random(1)) is True
        assert seed_demo(db) is False
