"""Health check endpoint."""
from __future__ import annotations

from flask import Blueprint
from sqlalchemy import text

from app.extensions import db
from app.utils.responses import error_response, success_response

health_bp = Blueprint("health", __name__, url_prefix="/api/v1")


@health_bp.get("/health")
def health_check():
    try:
        db.session.execute(text("SELECT 1"))
        return success_response(
            data={"status": "healthy", "database": "connected"},
            message="Service is healthy.",
        )
    except Exception:
        return error_response("Service database check failed.", status_code=503)
