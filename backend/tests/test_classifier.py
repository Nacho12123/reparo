import httpx
import pytest

from app.classifier import classify, classify_with_rules, normalize
from app.config import Settings
from app.models import Category, Priority


def test_normalize_removes_accents():
    assert normalize("Baño ELÉCTRICO") == "bano electrico"


@pytest.mark.parametrize(
    ("title", "description", "category", "priority"),
    [
        ("Enchufe con chispa", "Huele a quemado", Category.electrico, Priority.critica),
        ("Baño tapado", "El inodoro no funciona", Category.sanitario, Priority.alta),
        ("Proyector", "El proyector de la sala no enciende", Category.tecnologia, Priority.media),
        ("Pared rayada", "Es algo estético del pasillo", Category.estructura, Priority.baja),
        ("Extintor", "Revisar el extintor del pasillo", Category.seguridad, Priority.alta),
        ("Consulta", "Necesito ayuda con algo", Category.otro, Priority.media),
    ],
)
def test_rules(title, description, category, priority):
    s = classify_with_rules(title, description)
    assert (s.category, s.priority) == (category, priority)
    assert s.source == "reglas"
    assert 0 <= s.confidence <= 1


def test_risk_decides_category_over_place_words():
    s = classify_with_rules("Cables expuestos", "Junto a la escalera del segundo piso hay cables pelados")
    assert (s.category, s.priority) == (Category.electrico, Priority.critica)


def test_word_boundaries_avoid_false_matches():
    # "red" no debe detectarse dentro de "pared".
    assert classify_with_rules("Pared sucia", "").category is not Category.tecnologia


def test_uses_rules_without_api_key():
    assert classify("Silla rota", "", Settings(ai_api_key=None)).source == "reglas"


def _fake_llm(monkeypatch, content: str | Exception):
    def fake_post(*args, **kwargs):
        if isinstance(content, Exception):
            raise content
        request = httpx.Request("POST", "https://ia.test")
        return httpx.Response(200, request=request, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx, "post", fake_post)


def test_llm_answer_is_used(monkeypatch):
    _fake_llm(monkeypatch, '{"category": "mobiliario", "priority": "media", "confidence": 0.9, "reason": "Mueble"}')
    s = classify("Silla", "Silla sin respaldo", Settings(ai_api_key="x"))
    assert (s.source, s.category, s.priority) == ("ia", Category.mobiliario, Priority.media)


def test_llm_cannot_lower_a_critical_risk(monkeypatch):
    _fake_llm(monkeypatch, '{"category": "electrico", "priority": "baja", "confidence": 0.8, "reason": "x"}')
    s = classify("Cables expuestos", "En el pasillo", Settings(ai_api_key="x"))
    assert s.priority is Priority.critica


@pytest.mark.parametrize("bad", ["no es json", '{"category": "inventada", "priority": "alta"}', httpx.ConnectError("sin red")])
def test_falls_back_to_rules_when_llm_fails(monkeypatch, bad):
    _fake_llm(monkeypatch, bad)
    s = classify("Baño tapado", "", Settings(ai_api_key="x"))
    assert s.source == "reglas" and s.category is Category.sanitario
