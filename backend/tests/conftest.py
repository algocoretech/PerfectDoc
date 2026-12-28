"""Pytest fixtures for Perfectdoc backend tests."""
from __future__ import annotations

import io
import sys
from pathlib import Path

import pytest
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app
from app.config import TestingConfig
from app.extensions import db
from app.seed import seed_database


@pytest.fixture()
def app():
    application = create_app(TestingConfig)
    with application.app_context():
        db.create_all()
        seed_database()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def admin_headers(monkeypatch):
    def fake_verify(token: str):
        if token == "valid-admin-token":
            return {
                "uid": "test-admin-uid",
                "email": "admin@perfectdoc.in",
                "name": "Authorized Administrator",
            }
        if token == "other-user-token":
            return {
                "uid": "other-uid",
                "email": "intruder@example.com",
            }
        raise ValueError("Invalid token")

    monkeypatch.setattr("app.utils.auth.verify_firebase_id_token", fake_verify)
    return {"Authorization": "Bearer valid-admin-token"}


def make_test_image_bytes(fmt: str = "PNG", size=(20, 20)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(0, 40, 174))
    img.save(buf, format=fmt)
    return buf.getvalue()
