"""Add legal_documents table and inquiry consent flags safely.

Revision ID: 0002_legal_docs_and_consents
Revises: 0001_initial_schema
Create Date: 2026-12-28
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0002_legal_docs_and_consents"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None

assert len(revision) <= 32, f"Revision ID '{revision}' exceeds Alembic 32-char limit"

REQUIRED_LEGAL_DOC_COLUMNS = {
    "id",
    "slug",
    "title",
    "content",
    "is_active",
    "created_at",
    "updated_at",
}

INQUIRY_CONSENT_COLUMNS = (
    "consent_data",
    "consent_age",
    "consent_privacy",
)


def _ensure_legal_documents_table(inspector) -> None:
    existing_tables = set(inspector.get_table_names())

    if "legal_documents" not in existing_tables:
        op.create_table(
            "legal_documents",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("slug", sa.String(length=80), nullable=False),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_legal_documents_slug", "legal_documents", ["slug"], unique=True)
        op.create_index("ix_legal_documents_is_active", "legal_documents", ["is_active"], unique=False)
        return

    # Table already exists (e.g., from a partial MySQL DDL commit before version_num update failed)
    existing_cols = {col["name"] for col in inspector.get_columns("legal_documents")}
    missing_cols = REQUIRED_LEGAL_DOC_COLUMNS - existing_cols
    if missing_cols:
        raise RuntimeError(
            f"Existing 'legal_documents' table is missing required columns: {sorted(missing_cols)}"
        )

    existing_indexes = {idx["name"] for idx in inspector.get_indexes("legal_documents")}
    # Also consider unique constraints created implicitly on slug
    existing_uniques = {uc["name"] for uc in inspector.get_unique_constraints("legal_documents")}
    if "ix_legal_documents_slug" not in existing_indexes and "ix_legal_documents_slug" not in existing_uniques:
        op.create_index("ix_legal_documents_slug", "legal_documents", ["slug"], unique=True)
    if "ix_legal_documents_is_active" not in existing_indexes:
        op.create_index("ix_legal_documents_is_active", "legal_documents", ["is_active"], unique=False)


def _ensure_inquiry_consent_columns(inspector) -> None:
    existing_tables = set(inspector.get_table_names())
    if "inquiries" not in existing_tables:
        raise RuntimeError("Required base table 'inquiries' does not exist; cannot apply 0002 migration.")

    existing_cols = {col["name"] for col in inspector.get_columns("inquiries")}
    for col_name in INQUIRY_CONSENT_COLUMNS:
        if col_name not in existing_cols:
            op.add_column(
                "inquiries",
                sa.Column(col_name, sa.Boolean(), nullable=False, server_default=sa.false()),
            )


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    _ensure_legal_documents_table(inspector)
    _ensure_inquiry_consent_columns(inspector)


def downgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "inquiries" in existing_tables:
        existing_cols = {col["name"] for col in inspector.get_columns("inquiries")}
        for col_name in reversed(INQUIRY_CONSENT_COLUMNS):
            if col_name in existing_cols:
                op.drop_column("inquiries", col_name)

    if "legal_documents" in existing_tables:
        op.drop_table("legal_documents")
