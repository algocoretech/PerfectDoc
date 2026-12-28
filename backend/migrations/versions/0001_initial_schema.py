"""Initial Perfectdoc MySQL schema.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-28
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "service_categories",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("slug", sa.String(length=140), nullable=False),
        sa.Column("division", sa.Enum("document", "travel", name="division_enum"), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("icon", sa.String(length=80), nullable=False),
        sa.Column("image_url", sa.String(length=1024), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_service_categories_slug", "service_categories", ["slug"], unique=True)
    op.create_index("ix_service_categories_division", "service_categories", ["division"], unique=False)
    op.create_index("ix_service_categories_display_order", "service_categories", ["display_order"], unique=False)
    op.create_index("ix_service_categories_is_active", "service_categories", ["is_active"], unique=False)

    op.create_table(
        "services",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("division", sa.Enum("document", "travel", name="service_division_enum"), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("slug", sa.String(length=180), nullable=False),
        sa.Column("short_description", sa.String(length=500), nullable=False),
        sa.Column("detailed_description", sa.Text(), nullable=True),
        sa.Column("icon", sa.String(length=80), nullable=False),
        sa.Column("image_url", sa.String(length=1024), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("is_featured", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["service_categories.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_services_category_id", "services", ["category_id"], unique=False)
    op.create_index("ix_services_division", "services", ["division"], unique=False)
    op.create_index("ix_services_slug", "services", ["slug"], unique=True)
    op.create_index("ix_services_display_order", "services", ["display_order"], unique=False)
    op.create_index("ix_services_is_active", "services", ["is_active"], unique=False)
    op.create_index("ix_services_is_featured", "services", ["is_featured"], unique=False)

    op.create_table(
        "inquiries",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("reference_id", sa.String(length=32), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("mobile_number", sa.String(length=25), nullable=False),
        sa.Column("email", sa.String(length=160), nullable=True),
        sa.Column("division", sa.Enum("document", "travel", name="inquiry_division_enum"), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=True),
        sa.Column("category_name", sa.String(length=140), nullable=False),
        sa.Column("service_id", sa.Integer(), nullable=True),
        sa.Column("service_name", sa.String(length=180), nullable=True),
        sa.Column("subject", sa.String(length=200), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("status", sa.Enum("new", "in_progress", "resolved", "closed", name="inquiry_status_enum"), nullable=False),
        sa.Column("recaptcha_score", sa.Float(), nullable=True),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("user_agent", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["service_categories.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["service_id"], ["services.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_inquiries_reference_id", "inquiries", ["reference_id"], unique=True)
    op.create_index("ix_inquiries_full_name", "inquiries", ["full_name"], unique=False)
    op.create_index("ix_inquiries_mobile_number", "inquiries", ["mobile_number"], unique=False)
    op.create_index("ix_inquiries_email", "inquiries", ["email"], unique=False)
    op.create_index("ix_inquiries_division", "inquiries", ["division"], unique=False)
    op.create_index("ix_inquiries_category_id", "inquiries", ["category_id"], unique=False)
    op.create_index("ix_inquiries_service_id", "inquiries", ["service_id"], unique=False)
    op.create_index("ix_inquiries_status", "inquiries", ["status"], unique=False)

    op.create_table(
        "inquiry_email_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("inquiry_id", sa.Integer(), nullable=False),
        sa.Column("sender_email", sa.String(length=160), nullable=False),
        sa.Column("recipient_email", sa.String(length=160), nullable=False),
        sa.Column("status", sa.Enum("sent", "failed", "skipped", name="email_delivery_status_enum"), nullable=False),
        sa.Column("provider_message_id", sa.String(length=160), nullable=True),
        sa.Column("error_message", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["inquiry_id"], ["inquiries.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_inquiry_email_logs_inquiry_id", "inquiry_email_logs", ["inquiry_id"], unique=False)
    op.create_index("ix_inquiry_email_logs_status", "inquiry_email_logs", ["status"], unique=False)

    op.create_table(
        "gallery_categories",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("slug", sa.String(length=140), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_gallery_categories_slug", "gallery_categories", ["slug"], unique=True)
    op.create_index("ix_gallery_categories_display_order", "gallery_categories", ["display_order"], unique=False)
    op.create_index("ix_gallery_categories_is_active", "gallery_categories", ["is_active"], unique=False)

    op.create_table(
        "gallery_images",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("source_type", sa.Enum("cloudinary", "external_url", name="gallery_source_type_enum"), nullable=False),
        sa.Column("image_url", sa.String(length=1024), nullable=False),
        sa.Column("cloudinary_public_id", sa.String(length=255), nullable=True),
        sa.Column("mime_type", sa.String(length=64), nullable=True),
        sa.Column("file_size_bytes", sa.Integer(), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["gallery_categories.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_gallery_images_category_id", "gallery_images", ["category_id"], unique=False)
    op.create_index("ix_gallery_images_cloudinary_public_id", "gallery_images", ["cloudinary_public_id"], unique=False)
    op.create_index("ix_gallery_images_display_order", "gallery_images", ["display_order"], unique=False)
    op.create_index("ix_gallery_images_is_active", "gallery_images", ["is_active"], unique=False)

    op.create_table(
        "faqs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("page_type", sa.Enum("home", "contact", name="faq_page_type_enum"), nullable=False),
        sa.Column("question", sa.String(length=500), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_faqs_page_type", "faqs", ["page_type"], unique=False)
    op.create_index("ix_faqs_display_order", "faqs", ["display_order"], unique=False)
    op.create_index("ix_faqs_is_active", "faqs", ["is_active"], unique=False)

    op.create_table(
        "social_media_accounts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column(
            "platform",
            sa.Enum(
                "facebook",
                "instagram",
                "youtube",
                "whatsapp",
                "linkedin",
                "x",
                "telegram",
                "other",
                name="social_platform_enum",
            ),
            nullable=False,
        ),
        sa.Column("label", sa.String(length=80), nullable=False),
        sa.Column("profile_url", sa.String(length=512), nullable=False),
        sa.Column("display_order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_social_media_accounts_platform", "social_media_accounts", ["platform"], unique=False)
    op.create_index("ix_social_media_accounts_display_order", "social_media_accounts", ["display_order"], unique=False)
    op.create_index("ix_social_media_accounts_is_active", "social_media_accounts", ["is_active"], unique=False)

    op.create_table(
        "admin_profiles",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("firebase_uid", sa.String(length=128), nullable=False),
        sa.Column("email", sa.String(length=160), nullable=False),
        sa.Column("display_name", sa.String(length=120), nullable=False),
        sa.Column("avatar_url", sa.String(length=1024), nullable=True),
        sa.Column("avatar_cloudinary_public_id", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_admin_profiles_firebase_uid", "admin_profiles", ["firebase_uid"], unique=True)
    op.create_index("ix_admin_profiles_email", "admin_profiles", ["email"], unique=True)

    op.create_table(
        "activity_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("actor_email", sa.String(length=160), nullable=False),
        sa.Column("action", sa.String(length=80), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=True),
        sa.Column("description", sa.String(length=500), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_activity_logs_action", "activity_logs", ["action"], unique=False)
    op.create_index("ix_activity_logs_entity_type", "activity_logs", ["entity_type"], unique=False)
    op.create_index("ix_activity_logs_created_at", "activity_logs", ["created_at"], unique=False)


def downgrade():
    op.drop_table("activity_logs")
    op.drop_table("admin_profiles")
    op.drop_table("social_media_accounts")
    op.drop_table("faqs")
    op.drop_table("gallery_images")
    op.drop_table("gallery_categories")
    op.drop_table("inquiry_email_logs")
    op.drop_table("inquiries")
    op.drop_table("services")
    op.drop_table("service_categories")
