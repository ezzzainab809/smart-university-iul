"""Unit tests for the competency-model scoring (pure, no DB)."""

from app.services.competency_service import _fingerprint_from_passed


def test_empty_record():
    fp = _fingerprint_from_passed([])
    assert fp["courses_counted"] == 0
    assert fp["specialization"] is None
    assert all(d["proficiency"] == 0 for d in fp["domains"])
    assert len(fp["domains"]) == 7  # fixed taxonomy


def test_specialization_is_strongest_domain():
    # Two AI/ML courses with top grades -> AI/ML is the specialization.
    fp = _fingerprint_from_passed([("CCE270", "A"), ("CCE300", "A")])
    assert fp["specialization"] and fp["specialization"]["key"] == "ai_ml"
    ai = next(d for d in fp["domains"] if d["key"] == "ai_ml")
    assert ai["proficiency"] == 1.0
    assert fp["careers"]  # career alignment populated


def test_grade_lowers_proficiency():
    fp = _fingerprint_from_passed([("CCE300", "B")])  # B = 3.0/4.0 = 0.75
    ai = next(d for d in fp["domains"] if d["key"] == "ai_ml")
    assert abs(ai["proficiency"] - 0.75) < 1e-6


def test_fixed_domain_order():
    fp = _fingerprint_from_passed([("CCE210", "A")])
    keys = [d["key"] for d in fp["domains"]]
    assert keys[0] == "software_engineering"
    assert "data" in keys and "ai_ml" in keys


def test_unknown_course_ignored():
    fp = _fingerprint_from_passed([("NOPE999", "A")])
    assert all(d["proficiency"] == 0 for d in fp["domains"])
    assert fp["specialization"] is None
