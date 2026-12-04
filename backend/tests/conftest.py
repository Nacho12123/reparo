import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SEED_DEMO_DATA"] = "false"
os.environ["SECRET_KEY"] = "clave-de-pruebas-con-largo-suficiente-para-hs256"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="reparo-test-")
os.environ.pop("AI_API_KEY", None)

import pytest
from fastapi.testclient import TestClient

from app.db import Base, SessionLocal, engine
from app.main import app
from app.models import Location, Role, User
from app.security import hash_password

PASSWORD = "clave-segura"


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        db.add_all(
            [
                User(name="Admin", email="admin@test.cl", role=Role.admin, password_hash=hash_password(PASSWORD)),
                User(name="Técnico", email="tec@test.cl", role=Role.technician, password_hash=hash_password(PASSWORD)),
                User(name="Técnico 2", email="tec2@test.cl", role=Role.technician, password_hash=hash_password(PASSWORD)),
                User(name="Docente", email="doc@test.cl", role=Role.reporter, password_hash=hash_password(PASSWORD)),
                User(name="Docente 2", email="doc2@test.cl", role=Role.reporter, password_hash=hash_password(PASSWORD)),
                Location(building="Pabellón A", name="Sala 101", floor=1),
            ]
        )
        db.commit()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def login(client: TestClient, email: str) -> dict[str, str]:
    r = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def admin(client):
    return login(client, "admin@test.cl")


@pytest.fixture
def tech(client):
    return login(client, "tec@test.cl")


@pytest.fixture
def tech2(client):
    return login(client, "tec2@test.cl")


@pytest.fixture
def doc(client):
    return login(client, "doc@test.cl")


@pytest.fixture
def doc2(client):
    return login(client, "doc2@test.cl")


def report(client, headers, title="Enchufe con chispa", description="Sale humo del enchufe de la sala", **extra):
    files = extra.pop("files", None)
    data = {"title": title, "description": description, "location_id": "1", **extra}
    r = client.post("/api/incidents", data=data, headers=headers, files=files)
    assert r.status_code == 201, r.text
    return r.json()
