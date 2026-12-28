"""Tests for Alembic migrations: fresh database and partial-migration recovery."""
from __future__ import annotations

from pathlib import Path

from flask_migrate import current as alembic_current
from flask_migrate import upgrade as alembic_upgrade
import sqlalchemy as sa

from app import create_app
from app.config import BaseConfig
from app.extensions import db
from app.models import Inquiry, LegalDocument, ServiceCategory
from app.seed import seed_database


def _make_file_app(db_path: Path):
    class MigTestConfig(BaseConfig):
        TESTING = True
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{db_path}"
        RATELIMIT_ENABLED = False

    return create_app(MigTestConfig)


def test_fresh_database_migration_and_healthcheck(tmp_path):
    db_path = tmp_path / "fresh.db"
    app = _make_file_app(db_path)

    with app.app_context():
        alembic_upgrade(directory=str(Path(__file__).resolve().parents[1] / "migrations"))

        # Verify revision length fits Alembic's default 32-char version_num
        rev_row = db.session.execute(sa.text("SELECT version_num FROM alembic_version")).fetchone()
        assert rev_row is not None
        assert rev_row[0] == "0002_legal_docs_and_consents"
        assert len(rev_row[0]) <= 32

        inspector = sa.inspect(db.engine)
        tables = set(inspector.get_table_names())
        assert "legal_documents" in tables
        assert "inquiries" in tables

        inquiry_cols = {c["name"] for c in inspector.get_columns("inquiries")}
        assert {"consent_data", "consent_age", "consent_privacy"}.issubset(inquiry_cols)

        legal_indexes = {idx["name"] for idx in inspector.get_indexes("legal_documents")}
        assert {"ix_legal_documents_slug", "ix_legal_documents_is_active"}.issubset(legal_indexes)

        seed_database()
        assert LegalDocument.query.count() == 5
        assert ServiceCategory.query.count() == 12

    client = app.test_client()
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.get_json()["data"]["status"] == "healthy"


def test_all_0002_ddl_committed_before_version_update_failure(tmp_path):
    """Simulate case where legal_documents AND all 3 consent columns were committed before version_num failed."""
    db_path = tmp_path / "all_ddl_committed.db"
    mig_dir = str(Path(__file__).resolve().parents[1] / "migrations")
    app = _make_file_app(db_path)

    with app.app_context():
        alembic_upgrade(directory=mig_dir, revision="0001_initial_schema")
        db.session.execute(
            sa.text(
                "CREATE TABLE legal_documents ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                "slug VARCHAR(80) NOT NULL, "
                "title VARCHAR(160) NOT NULL, "
                "content TEXT NOT NULL, "
                "is_active BOOLEAN NOT NULL, "
                "created_at DATETIME NOT NULL, "
                "updated_at DATETIME NOT NULL)"
            )
        )
        db.session.execute(sa.text("CREATE UNIQUE INDEX ix_legal_documents_slug ON legal_documents (slug)"))
        db.session.execute(sa.text("CREATE INDEX ix_legal_documents_is_active ON legal_documents (is_active)"))
        db.session.execute(
            sa.text(
                "INSERT INTO legal_documents (slug, title, content, is_active, created_at, updated_at) "
                "VALUES ('privacy-policy', 'Custom Privacy', '<p>Keep me</p>', 1, '2026-12-28 00:00:00', '2026-12-28 00:00:00')"
            )
        )
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_data BOOLEAN NOT NULL DEFAULT 0"))
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_age BOOLEAN NOT NULL DEFAULT 0"))
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_privacy BOOLEAN NOT NULL DEFAULT 0"))
        db.session.commit()

        alembic_upgrade(directory=mig_dir, revision="head")
        rev_after = db.session.execute(sa.text("SELECT version_num FROM alembic_version")).fetchone()[0]
        assert rev_after == "0002_legal_docs_and_consents"

        # Existing legal_documents row preserved; seed adds only missing slugs
        seed_database()
        priv = LegalDocument.query.filter_by(slug="privacy-policy").first()
        assert priv is not None
        assert priv.title == "Custom Privacy"
        assert LegalDocument.query.count() == 5


def test_partial_migration_recovery_preserves_existing_data(tmp_path):
    """Simulate exact VPS partial-failure state:
    - alembic_version is stuck at '0001_initial_schema'
    - Existing business & inquiry records exist
    - legal_documents table (and indexes) already exist from partial 0002 DDL commit
    - inquiries consent_* columns may be absent or partially present
    """
    db_path = tmp_path / "partial.db"
    mig_dir = str(Path(__file__).resolve().parents[1] / "migrations")
    app = _make_file_app(db_path)

    with app.app_context():
        # Step 1: Migrate only to 0001_initial_schema
        alembic_upgrade(directory=mig_dir, revision="0001_initial_schema")

        # Insert existing production-like data under 0001 schema
        db.session.execute(
            sa.text(
                "INSERT INTO service_categories "
                "(name, slug, division, description, icon, display_order, is_active, created_at, updated_at) "
                "VALUES ('Existing Category', 'existing-cat', 'document', 'Existing desc', 'folder', 1, 1, '2026-12-28 00:00:00', '2026-12-28 00:00:00')"
            )
        )
        db.session.execute(
            sa.text(
                "INSERT INTO inquiries "
                "(reference_id, full_name, mobile_number, division, category_name, subject, message, status, created_at, updated_at) "
                "VALUES ('PD-20261228-9999', 'Existing Customer', '9876543210', 'document', 'Existing Category', 'Existing Subject', 'Existing inquiry message preserved.', 'new', '2026-12-28 00:00:00', '2026-12-28 00:00:00')"
            )
        )

        # Step 2: Simulate partial 0002 failure (legal_documents + 1 consent column created, version_num still 0001)
        db.session.execute(
            sa.text(
                "CREATE TABLE legal_documents ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                "slug VARCHAR(80) NOT NULL, "
                "title VARCHAR(160) NOT NULL, "
                "content TEXT NOT NULL, "
                "is_active BOOLEAN NOT NULL, "
                "created_at DATETIME NOT NULL, "
                "updated_at DATETIME NOT NULL)"
            )
        )
        db.session.execute(sa.text("CREATE UNIQUE INDEX ix_legal_documents_slug ON legal_documents (slug)"))
        db.session.execute(sa.text("CREATE INDEX ix_legal_documents_is_active ON legal_documents (is_active)"))
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_data BOOLEAN NOT NULL DEFAULT 0"))
        db.session.commit()

        # Verify stuck state before recovery
        rev_before = db.session.execute(sa.text("SELECT version_num FROM alembic_version")).fetchone()[0]
        assert rev_before == "0001_initial_schema"

        # Step 3: Run normal Alembic upgrade to head (must recover without error & preserve data!)
        alembic_upgrade(directory=mig_dir, revision="head")

        rev_after = db.session.execute(sa.text("SELECT version_num FROM alembic_version")).fetchone()[0]
        assert rev_after == "0002_legal_docs_and_consents"

        # Verify all columns now exist
        inspector = sa.inspect(db.engine)
        inquiry_cols = {c["name"] for c in inspector.get_columns("inquiries")}
        assert {"consent_data", "consent_age", "consent_privacy"}.issubset(inquiry_cols)

        # Verify existing records were NOT deleted or corrupted
        cat_count = db.session.execute(sa.text("SELECT COUNT(*) FROM service_categories")).scalar()
        assert cat_count == 1
        preserved_inq = Inquiry.query.filter_by(reference_id="PD-20261228-9999").first()
        assert preserved_inq is not None
        assert preserved_inq.full_name == "Existing Customer"
        assert preserved_inq.consent_data is False

        # Verify seed works on recovered database
        seed_database()
        assert LegalDocument.query.count() == 5

    client = app.test_client()
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.get_json()["data"]["status"] == "healthy"


def test_all_0002_ddl_committed_before_version_update_failure(tmp_path):
    """Simulate case where legal_documents AND all 3 consent columns were committed before version_num failed."""
    db_path = tmp_path / "all_ddl_committed.db"
    mig_dir = str(Path(__file__).resolve().parents[1] / "migrations")
    app = _make_file_app(db_path)

    with app.app_context():
        alembic_upgrade(directory=mig_dir, revision="0001_initial_schema")
        db.session.execute(
            sa.text(
                "CREATE TABLE legal_documents ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                "slug VARCHAR(80) NOT NULL, "
                "title VARCHAR(160) NOT NULL, "
                "content TEXT NOT NULL, "
                "is_active BOOLEAN NOT NULL, "
                "created_at DATETIME NOT NULL, "
                "updated_at DATETIME NOT NULL)"
            )
        )
        db.session.execute(sa.text("CREATE UNIQUE INDEX ix_legal_documents_slug ON legal_documents (slug)"))
        db.session.execute(sa.text("CREATE INDEX ix_legal_documents_is_active ON legal_documents (is_active)"))
        db.session.execute(
            sa.text(
                "INSERT INTO legal_documents (slug, title, content, is_active, created_at, updated_at) "
                "VALUES ('privacy-policy', 'Custom Privacy', '<p>Keep me</p>', 1, '2026-12-28 00:00:00', '2026-12-28 00:00:00')"
            )
        )
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_data BOOLEAN NOT NULL DEFAULT 0"))
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_age BOOLEAN NOT NULL DEFAULT 0"))
        db.session.execute(sa.text("ALTER TABLE inquiries ADD COLUMN consent_privacy BOOLEAN NOT NULL DEFAULT 0"))
        db.session.commit()

        alembic_upgrade(directory=mig_dir, revision="head")
        rev_after = db.session.execute(sa.text("SELECT version_num FROM alembic_version")).fetchone()[0]
        assert rev_after == "0002_legal_docs_and_consents"

        # Existing legal_documents row preserved; seed adds only missing slugs
        seed_database()
        priv = LegalDocument.query.filter_by(slug="privacy-policy").first()
        assert priv is not None
        assert priv.title == "Custom Privacy"
        assert LegalDocument.query.count() == 5
