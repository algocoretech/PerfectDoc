"""Flask application factory for Perfectdoc REST API."""
from __future__ import annotations

import logging
import os

from dotenv import load_dotenv
from flask import Flask, request
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import BaseConfig
from app.extensions import db, limiter, migrate
from app.routes.admin import admin_bp
from app.routes.health import health_bp
from app.routes.public import public_bp
from app.utils.auth import init_firebase_app
from app.utils.responses import error_response


def create_app(config_object=BaseConfig) -> Flask:
    load_dotenv()

    app = Flask(__name__)
    app.config.from_object(config_object)

    # Respect reverse proxy headers (Nginx / Cloudflare Tunnel)
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_port=1)

    logging.basicConfig(
        level=getattr(logging, app.config.get("LOG_LEVEL", "INFO"), logging.INFO),
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )
    logger = logging.getLogger("perfectdoc.api")

    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)

    # Strict CORS configuration (never wildcard *)
    allowed_origins = app.config.get("CORS_ORIGINS", [])
    CORS(
        app,
        resources={r"/api/*": {"origins": allowed_origins}},
        supports_credentials=False,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        max_age=3600,
    )

    # Initialize Firebase Admin SDK (non-fatal if credentials not mounted yet)
    if not app.config.get("TESTING"):
        init_firebase_app(app)

    # Register blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(public_bp)
    app.register_blueprint(admin_bp)

    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.before_request
    def log_api_request():
        if request.path != "/api/v1/health":
            logger.info("%s %s ip=%s", request.method, request.path, request.remote_addr)

    @app.errorhandler(400)
    def handle_400(_):
        return error_response("Bad request.", status_code=400)

    @app.errorhandler(401)
    def handle_401(_):
        return error_response("Authentication required.", status_code=401)

    @app.errorhandler(403)
    def handle_403(_):
        return error_response("Access denied.", status_code=403)

    @app.errorhandler(404)
    def handle_404(_):
        return error_response("Requested resource not found.", status_code=404)

    @app.errorhandler(405)
    def handle_405(_):
        return error_response("Method not allowed.", status_code=405)

    @app.errorhandler(413)
    def handle_413(_):
        return error_response("Uploaded payload exceeds maximum allowed size.", status_code=413)

    @app.errorhandler(429)
    def handle_429(_):
        return error_response("Too many requests. Please slow down and try again shortly.", status_code=429)

    @app.errorhandler(500)
    def handle_500(exc):
        logger.exception("Unhandled internal error: %s", exc)
        return error_response("An unexpected server error occurred.", status_code=500)

    return app
