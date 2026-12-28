"""Add legal_documents table and inquiry consent flags.

Revision ID: 0002_legal_documents_and_consents
Revises: 0001_initial_schema
Create Date: 2026-12-28
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_legal_documents_and_consents"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade():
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

    op.add_column("inquiries", sa.Column("consent_data", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("inquiries", sa.Column("consent_age", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("inquiries", sa.Column("consent_privacy", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column("inquiries", "consent_privacy")
    op.drop_column("inquiries", "consent_age")
    op.drop_column("inquiries", "consent_data")
    op.drop_table("legal_documents")
