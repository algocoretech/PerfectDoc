"""Firebase Admin SDK initialization and strict single-admin request verification."""
from __future__ import annotations

import json
import logging
import os
from functools import wraps

import firebase_admin
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials
from flask import current_app, g, request

from app.utils.responses import error_response

logger = logging.getLogger(__name__)


def init_firebase_app(app) -> bool:
    """Initialize Firebase Admin SDK once using environment configuration."""
    if firebase_admin._apps:
        return True

    creds_json = app.config.get("FIREBASE_ADMIN_CREDENTIALS_JSON", "")
    creds_path = app.config.get("FIREBASE_ADMIN_CREDENTIALS_PATH", "")
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))

    def _resolve_file(candidate: str) -> str | None:
        if not candidate:
            return None
        if os.path.isfile(candidate):
            return candidate
        rel = os.path.join(project_root, candidate.lstrip("./"))
        if os.path.isfile(rel):
            return rel
        return None

    try:
        if creds_json:
            if creds_json.lstrip().startswith("{"):
                cert_dict = json.loads(creds_json)
                cred = credentials.Certificate(cert_dict)
                firebase_admin.initialize_app(cred)
                logger.info("Firebase Admin SDK initialized from inline JSON configuration.")
                return True
            resolved = _resolve_file(creds_json)
            if resolved:
                cred = credentials.Certificate(resolved)
                firebase_admin.initialize_app(cred)
                logger.info("Firebase Admin SDK initialized from credentials file.")
                return True

        resolved_path = _resolve_file(creds_path) or _resolve_file("secrets/firebase-adminsdk.json")
        if resolved_path:
            cred = credentials.Certificate(resolved_path)
            firebase_admin.initialize_app(cred)
            logger.info("Firebase Admin SDK initialized from credentials file.")
            return True

        logger.warning("Firebase Admin SDK credentials not configured; protected admin routes will deny access.")
        return False
    except Exception as exc:
        logger.error("Failed to initialize Firebase Admin SDK: %s", exc)
        return False


def verify_firebase_id_token(id_token: str) -> dict:
    """Verify Firebase ID token using Firebase Admin SDK."""
    if not firebase_admin._apps:
        initialized = init_firebase_app(current_app)
        if not initialized:
            raise RuntimeError("Firebase authentication service is not configured on the server.")
    return firebase_auth.verify_id_token(id_token, check_revoked=True)


def is_authorized_admin(decoded_token: dict) -> bool:
    """Ensure the authenticated Firebase user matches the single authorized admin."""
    authorized_email = (current_app.config.get("ADMIN_AUTHORIZED_EMAIL") or "").strip().lower()
    authorized_uid = (current_app.config.get("ADMIN_AUTHORIZED_UID") or "").strip()

    if not authorized_email and not authorized_uid:
        logger.error("Neither ADMIN_AUTHORIZED_EMAIL nor ADMIN_AUTHORIZED_UID is configured.")
        return False

    token_email = (decoded_token.get("email") or "").strip().lower()
    token_uid = (decoded_token.get("uid") or "").strip()

    if authorized_uid and token_uid != authorized_uid:
        return False
    if authorized_email and token_email != authorized_email:
        return False
    return True


def require_admin_auth(fn):
    """Decorator protecting admin endpoints with Firebase ID token verification."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return error_response("Authentication required.", status_code=401)

        token = auth_header.split(" ", 1)[1].strip()
        if not token:
            return error_response("Missing authentication token.", status_code=401)

        try:
            decoded = verify_firebase_id_token(token)
        except RuntimeError:
            return error_response("Authentication service is not configured.", status_code=503)
        except Exception as exc:
            logger.warning("Invalid or expired Firebase token: %s", type(exc).__name__)
            return error_response("Invalid or expired session. Please log in again.", status_code=401)

        if not is_authorized_admin(decoded):
            return error_response("You are not authorized to access the admin panel.", status_code=403)

        g.admin_token = decoded
        g.admin_uid = decoded.get("uid", "")
        g.admin_email = (decoded.get("email") or "").lower()
        return fn(*args, **kwargs)

    return wrapper
