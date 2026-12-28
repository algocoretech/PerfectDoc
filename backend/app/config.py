"""Application configuration loaded exclusively from environment variables."""
from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv

# Load .env before evaluating BaseConfig class attributes (supports Gunicorn & CLI)
_PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(_PROJECT_ROOT / ".env")
load_dotenv()


def _parse_bool(val: str | None, default: bool = False) -> bool:
    if val is None or val == "":
        return default
    return val.strip().lower() in {"1", "true", "yes", "on"}


def _parse_csv(val: str | None, default: list[str]) -> list[str]:
    if not val:
        return default
    items = [item.strip() for item in val.split(",") if item.strip()]
    return items or default


def _build_database_uri() -> str:
    explicit = os.getenv("DATABASE_URL", "").strip()
    if explicit:
        return explicit

    host = os.getenv("MYSQL_HOST", "mysql").strip()
    port = os.getenv("MYSQL_PORT", "3306").strip()
    db_name = os.getenv("MYSQL_DATABASE", "perfectdoc_db").strip()
    user = os.getenv("MYSQL_USER", "perfectdoc_user").strip()
    password = os.getenv("MYSQL_PASSWORD", "")

    if user and password:
        return (
            f"mysql+pymysql://{quote_plus(user)}:{quote_plus(password)}"
            f"@{host}:{port}/{db_name}?charset=utf8mb4"
        )
    # Fallback for local unit testing only when DATABASE_URL and MYSQL_PASSWORD are unset
    return "sqlite:///perfectdoc_local.db"


class BaseConfig:
    SECRET_KEY = os.getenv("SECRET_KEY") or os.urandom(32).hex()
    DEBUG = _parse_bool(os.getenv("APP_DEBUG"), False)
    TESTING = False

    PUBLIC_SITE_URL = os.getenv("PUBLIC_SITE_URL", "https://perfectdoc.in").rstrip("/")
    ADMIN_PANEL_URL = os.getenv("ADMIN_PANEL_URL", "https://admin.perfectdoc.in").rstrip("/")
    BACKEND_API_URL = os.getenv("BACKEND_API_URL", "https://perfectdoc.in/api/v1").rstrip("/")

    ALLOWED_HOSTS = _parse_csv(
        os.getenv("ALLOWED_HOSTS"),
        ["perfectdoc.in", "www.perfectdoc.in", "admin.perfectdoc.in", "localhost", "127.0.0.1"],
    )
    CORS_ORIGINS = _parse_csv(
        os.getenv("CORS_ORIGINS"),
        ["https://perfectdoc.in", "https://www.perfectdoc.in", "https://admin.perfectdoc.in"],
    )

    SQLALCHEMY_DATABASE_URI = _build_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
    }

    # Business metadata (non-secret)
    BUSINESS_NAME = os.getenv("BUSINESS_NAME", "Perfect Document & Travel Center")
    BUSINESS_BRAND = os.getenv("BUSINESS_BRAND", "Perfectdoc")
    DOC_EMAIL = os.getenv("DOC_EMAIL", "doc@perfectdoc.in")
    TRAVEL_EMAIL = os.getenv("TRAVEL_EMAIL", "travel@perfectdoc.in")
    SUPPORT_EMAIL = os.getenv("SUPPORT_EMAIL", "support@perfectdoc.in")
    PRIMARY_PHONE = os.getenv("PRIMARY_PHONE", "6009860400")
    ALTERNATE_PHONE = os.getenv("ALTERNATE_PHONE", "6009870300")
    BUSINESS_ADDRESS = os.getenv(
        "BUSINESS_ADDRESS",
        "Sco Number 1 Ms Enclave Near Cozy Homes Dhakol (Zirakpur) Tehsil Sas Nagar Mohali (140603)",
    )

    # Firebase Auth
    FIREBASE_ADMIN_CREDENTIALS_PATH = os.getenv("FIREBASE_ADMIN_CREDENTIALS_PATH", "").strip()
    FIREBASE_ADMIN_CREDENTIALS_JSON = os.getenv("FIREBASE_ADMIN_CREDENTIALS_JSON", "").strip()
    FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    FIREBASE_WEB_API_KEY = os.getenv("FIREBASE_WEB_API_KEY", "").strip()
    FIREBASE_AUTH_DOMAIN = os.getenv("FIREBASE_AUTH_DOMAIN", "").strip()
    FIREBASE_STORAGE_BUCKET = os.getenv("FIREBASE_STORAGE_BUCKET", "").strip()
    FIREBASE_MESSAGING_SENDER_ID = os.getenv("FIREBASE_MESSAGING_SENDER_ID", "").strip()
    FIREBASE_APP_ID = os.getenv("FIREBASE_APP_ID", "").strip()
    ADMIN_AUTHORIZED_EMAIL = os.getenv("ADMIN_AUTHORIZED_EMAIL", "").strip().lower()
    ADMIN_AUTHORIZED_UID = os.getenv("ADMIN_AUTHORIZED_UID", "").strip()

    # Resend
    RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip()
    RESEND_SENDER_EMAIL = os.getenv("RESEND_SENDER_EMAIL", "no-reply@perfectdoc.in").strip()
    INQUIRY_ALERT_RECIPIENT = os.getenv("INQUIRY_ALERT_RECIPIENT", "support@perfectdoc.in").strip()

    # Cloudinary
    CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "").strip()
    CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    CLOUDINARY_GALLERY_FOLDER = os.getenv("CLOUDINARY_GALLERY_FOLDER", "perfectdoc/gallery").strip()
    CLOUDINARY_ADMIN_FOLDER = os.getenv("CLOUDINARY_ADMIN_FOLDER", "perfectdoc/admin").strip()

    # Google reCAPTCHA v3
    RECAPTCHA_SITE_KEY = os.getenv("RECAPTCHA_SITE_KEY", "").strip()
    RECAPTCHA_SECRET_KEY = os.getenv("RECAPTCHA_SECRET_KEY", "").strip()
    RECAPTCHA_EXPECTED_ACTION = os.getenv("RECAPTCHA_EXPECTED_ACTION", "inquiry_submit").strip()
    RECAPTCHA_MIN_SCORE = float(os.getenv("RECAPTCHA_MIN_SCORE", "0.5"))

    # Limits & Uploads
    MAX_IMAGE_UPLOAD_BYTES = int(os.getenv("MAX_IMAGE_UPLOAD_BYTES", str(1024 * 1024)))
    MAX_CONTENT_LENGTH = 2 * 1024 * 1024  # 2MB HTTP envelope cap for 1MB image + form metadata
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    INQUIRY_RATE_LIMIT = os.getenv("INQUIRY_RATE_LIMIT", "5 per minute;25 per hour")
    ADMIN_RATE_LIMIT = os.getenv("ADMIN_RATE_LIMIT", "120 per minute")
    PUBLIC_RATE_LIMIT = os.getenv("PUBLIC_RATE_LIMIT", "240 per minute")
    LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()


class TestingConfig(BaseConfig):
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    RATELIMIT_ENABLED = False
    RECAPTCHA_SECRET_KEY = "test-recaptcha-secret"
    RECAPTCHA_SITE_KEY = "test-recaptcha-site-key"
    ADMIN_AUTHORIZED_EMAIL = "admin@perfectdoc.in"
    ADMIN_AUTHORIZED_UID = "test-admin-uid"
