"""Tests for public website REST API endpoints and inquiry submission flow."""
from __future__ import annotations

from app.extensions import db
from app.models import Inquiry, InquiryEmailLog, ServiceCategory


def test_health_and_public_config(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.get_json()["data"]["status"] == "healthy"

    cfg = client.get("/api/v1/public/config")
    assert cfg.status_code == 200
    data = cfg.get_json()["data"]
    assert data["doc_email"] == "doc@perfectdoc.in"
    assert data["travel_email"] == "travel@perfectdoc.in"
    assert "RECAPTCHA_SECRET_KEY" not in str(data)


def test_public_categories_hide_inactive(client, app):
    with app.app_context():
        cat = ServiceCategory.query.filter_by(division="document").first()
        cat.is_active = False
        db.session.commit()
        hidden_slug = cat.slug

    res = client.get("/api/v1/public/categories?division=document")
    assert res.status_code == 200
    slugs = [c["slug"] for c in res.get_json()["data"]]
    assert hidden_slug not in slugs


def test_public_faqs_separated_by_page_type(client):
    home = client.get("/api/v1/public/faqs?page_type=home")
    contact = client.get("/api/v1/public/faqs?page_type=contact")
    assert home.status_code == 200
    assert contact.status_code == 200
    assert len(home.get_json()["data"]) >= 1
    assert len(contact.get_json()["data"]) >= 1

    bad = client.get("/api/v1/public/faqs?page_type=invalid")
    assert bad.status_code == 400


def test_inquiry_rejects_failed_recaptcha(client, monkeypatch):
    monkeypatch.setattr(
        "app.routes.public.verify_recaptcha_token",
        lambda token, remote_ip=None: (False, None, "Security verification failed."),
    )
    res = client.post(
        "/api/v1/public/inquiries",
        json={
            "full_name": "Test Visitor",
            "mobile_number": "9876543210",
            "division": "document",
            "category_name": "CSC Services",
            "message": "Need help with citizen application form.",
            "consent_data": True,
            "consent_age": True,
            "consent_privacy": True,
            "recaptcha_token": "bad-token",
        },
    )
    assert res.status_code == 400
    assert res.get_json()["success"] is False


def test_inquiry_saves_even_when_email_fails(client, app, monkeypatch):
    monkeypatch.setattr(
        "app.routes.public.verify_recaptcha_token",
        lambda token, remote_ip=None: (True, 0.9, ""),
    )
    monkeypatch.setattr(
        "app.routes.public.send_inquiry_alert_email",
        lambda inquiry: ("failed", None, "Simulated Resend outage"),
    )

    payload = {
        "full_name": "Harpreet Singh",
        "mobile_number": "9876501234",
        "email": "harpreet@example.com",
        "division": "travel",
        "category_name": "Passport Assistance",
        "subject": "Fresh Passport",
        "message": "Looking for guidance on fresh passport documentation.",
        "consent_data": True,
        "consent_age": True,
        "consent_privacy": True,
        "recaptcha_token": "valid-mock-token",
    }

    # Missing declarations rejected
    missing_consent = dict(payload, consent_age=False)
    assert client.post("/api/v1/public/inquiries", json=missing_consent).status_code == 400

    res = client.post("/api/v1/public/inquiries", json=payload)
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert data["reference_id"].startswith("PD-")

    with app.app_context():
        inq = Inquiry.query.filter_by(reference_id=data["reference_id"]).first()
        assert inq is not None
        assert inq.status == "new"
        log = InquiryEmailLog.query.filter_by(inquiry_id=inq.id).first()
        assert log is not None
        assert log.status == "failed"

    # Duplicate guard within 60s
    dup = client.post("/api/v1/public/inquiries", json=payload)
    assert dup.status_code == 429


def test_public_legal_documents_endpoints(client):
    res = client.get("/api/v1/public/legal-documents")
    assert res.status_code == 200
    slugs = {d["slug"] for d in res.get_json()["data"]}
    assert {
        "privacy-policy",
        "refund-cancellation-policy",
        "terms-and-conditions",
        "cookie-policy",
        "disclaimer",
    }.issubset(slugs)

    doc = client.get("/api/v1/public/legal-documents/cookie-policy")
    assert doc.status_code == 200
    assert "Cookie" in doc.get_json()["data"]["title"]
