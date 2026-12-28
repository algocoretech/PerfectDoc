"""Normalized SQLAlchemy models for Perfectdoc MySQL database."""
from __future__ import annotations

from datetime import datetime, timezone

from app.extensions import db


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class TimestampMixin:
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)


class ServiceCategory(TimestampMixin, db.Model):
    __tablename__ = "service_categories"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(120), nullable=False)
    slug = db.Column(db.String(140), nullable=False, unique=True, index=True)
    division = db.Column(
        db.Enum("document", "travel", name="division_enum"),
        nullable=False,
        index=True,
    )
    description = db.Column(db.Text, nullable=True)
    icon = db.Column(db.String(80), nullable=False, default="folder_open")
    image_url = db.Column(db.String(1024), nullable=True)
    display_order = db.Column(db.Integer, nullable=False, default=1, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    services = db.relationship(
        "Service",
        back_populates="category",
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(self, include_services: bool = False) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "division": self.division,
            "description": self.description or "",
            "icon": self.icon,
            "image_url": self.image_url or "",
            "display_order": self.display_order,
            "is_active": self.is_active,
            "service_count": len(self.services),
            "active_service_count": sum(1 for s in self.services if s.is_active),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_services:
            data["services"] = [
                s.to_dict()
                for s in sorted(self.services, key=lambda x: (x.display_order, x.id))
            ]
        return data


class Service(TimestampMixin, db.Model):
    __tablename__ = "services"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    category_id = db.Column(
        db.Integer,
        db.ForeignKey("service_categories.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    division = db.Column(
        db.Enum("document", "travel", name="service_division_enum"),
        nullable=False,
        index=True,
    )
    name = db.Column(db.String(160), nullable=False)
    slug = db.Column(db.String(180), nullable=False, unique=True, index=True)
    short_description = db.Column(db.String(500), nullable=False, default="")
    detailed_description = db.Column(db.Text, nullable=True)
    icon = db.Column(db.String(80), nullable=False, default="description")
    image_url = db.Column(db.String(1024), nullable=True)
    display_order = db.Column(db.Integer, nullable=False, default=1, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    is_featured = db.Column(db.Boolean, nullable=False, default=False, index=True)

    category = db.relationship("ServiceCategory", back_populates="services")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else "",
            "category_slug": self.category.slug if self.category else "",
            "division": self.division,
            "name": self.name,
            "slug": self.slug,
            "short_description": self.short_description or "",
            "detailed_description": self.detailed_description or "",
            "icon": self.icon,
            "image_url": self.image_url or "",
            "display_order": self.display_order,
            "is_active": self.is_active,
            "is_featured": self.is_featured,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Inquiry(TimestampMixin, db.Model):
    __tablename__ = "inquiries"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    reference_id = db.Column(db.String(32), nullable=False, unique=True, index=True)
    full_name = db.Column(db.String(120), nullable=False, index=True)
    mobile_number = db.Column(db.String(25), nullable=False, index=True)
    email = db.Column(db.String(160), nullable=True, index=True)
    division = db.Column(
        db.Enum("document", "travel", name="inquiry_division_enum"),
        nullable=False,
        index=True,
    )
    category_id = db.Column(
        db.Integer,
        db.ForeignKey("service_categories.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    category_name = db.Column(db.String(140), nullable=False, default="")
    service_id = db.Column(
        db.Integer,
        db.ForeignKey("services.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    service_name = db.Column(db.String(180), nullable=True, default="")
    subject = db.Column(db.String(200), nullable=False, default="")
    message = db.Column(db.Text, nullable=False)
    status = db.Column(
        db.Enum("new", "in_progress", "resolved", "closed", name="inquiry_status_enum"),
        nullable=False,
        default="new",
        index=True,
    )
    recaptcha_score = db.Column(db.Float, nullable=True)
    consent_data = db.Column(db.Boolean, nullable=False, default=False)
    consent_age = db.Column(db.Boolean, nullable=False, default=False)
    consent_privacy = db.Column(db.Boolean, nullable=False, default=False)
    ip_address = db.Column(db.String(64), nullable=True)
    user_agent = db.Column(db.String(255), nullable=True)

    email_logs = db.relationship(
        "InquiryEmailLog",
        back_populates="inquiry",
        cascade="all, delete-orphan",
        order_by="InquiryEmailLog.created_at.desc()",
    )

    def to_dict(self, include_logs: bool = False) -> dict:
        data = {
            "id": self.id,
            "reference_id": self.reference_id,
            "full_name": self.full_name,
            "mobile_number": self.mobile_number,
            "email": self.email or "",
            "division": self.division,
            "category_id": self.category_id,
            "category_name": self.category_name,
            "service_id": self.service_id,
            "service_name": self.service_name or "",
            "subject": self.subject or "",
            "message": self.message,
            "status": self.status,
            "consent_data": bool(self.consent_data),
            "consent_age": bool(self.consent_age),
            "consent_privacy": bool(self.consent_privacy),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_logs:
            data["email_logs"] = [log.to_dict() for log in self.email_logs]
        return data


class InquiryEmailLog(db.Model):
    __tablename__ = "inquiry_email_logs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    inquiry_id = db.Column(
        db.Integer,
        db.ForeignKey("inquiries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    sender_email = db.Column(db.String(160), nullable=False)
    recipient_email = db.Column(db.String(160), nullable=False)
    status = db.Column(
        db.Enum("sent", "failed", "skipped", name="email_delivery_status_enum"),
        nullable=False,
        index=True,
    )
    provider_message_id = db.Column(db.String(160), nullable=True)
    error_message = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    inquiry = db.relationship("Inquiry", back_populates="email_logs")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "inquiry_id": self.inquiry_id,
            "sender_email": self.sender_email,
            "recipient_email": self.recipient_email,
            "status": self.status,
            "provider_message_id": self.provider_message_id or "",
            "error_message": self.error_message or "",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class GalleryCategory(TimestampMixin, db.Model):
    __tablename__ = "gallery_categories"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(120), nullable=False)
    slug = db.Column(db.String(140), nullable=False, unique=True, index=True)
    description = db.Column(db.Text, nullable=True)
    display_order = db.Column(db.Integer, nullable=False, default=1, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    images = db.relationship(
        "GalleryImage",
        back_populates="category",
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "description": self.description or "",
            "display_order": self.display_order,
            "is_active": self.is_active,
            "image_count": len(self.images),
            "active_image_count": sum(1 for img in self.images if img.is_active),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class GalleryImage(TimestampMixin, db.Model):
    __tablename__ = "gallery_images"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    category_id = db.Column(
        db.Integer,
        db.ForeignKey("gallery_categories.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = db.Column(db.String(160), nullable=False, default="")
    description = db.Column(db.Text, nullable=True)
    source_type = db.Column(
        db.Enum("cloudinary", "external_url", name="gallery_source_type_enum"),
        nullable=False,
        default="cloudinary",
    )
    image_url = db.Column(db.String(1024), nullable=False)
    cloudinary_public_id = db.Column(db.String(255), nullable=True, index=True)
    mime_type = db.Column(db.String(64), nullable=True)
    file_size_bytes = db.Column(db.Integer, nullable=True)
    display_order = db.Column(db.Integer, nullable=False, default=1, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    category = db.relationship("GalleryCategory", back_populates="images")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else "",
            "category_slug": self.category.slug if self.category else "",
            "title": self.title or "",
            "description": self.description or "",
            "source_type": self.source_type,
            "image_url": self.image_url,
            "cloudinary_public_id": self.cloudinary_public_id or "",
            "mime_type": self.mime_type or "",
            "file_size_bytes": self.file_size_bytes,
            "display_order": self.display_order,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class FAQ(TimestampMixin, db.Model):
    __tablename__ = "faqs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    page_type = db.Column(
        db.Enum("home", "contact", name="faq_page_type_enum"),
        nullable=False,
        index=True,
    )
    question = db.Column(db.String(500), nullable=False)
    answer = db.Column(db.Text, nullable=False)
    display_order = db.Column(db.Integer, nullable=False, default=1, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "page_type": self.page_type,
            "question": self.question,
            "answer": self.answer,
            "display_order": self.display_order,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class SocialMediaAccount(TimestampMixin, db.Model):
    __tablename__ = "social_media_accounts"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    platform = db.Column(
        db.Enum(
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
        index=True,
    )
    label = db.Column(db.String(80), nullable=False, default="")
    profile_url = db.Column(db.String(512), nullable=False)
    display_order = db.Column(db.Integer, nullable=False, default=1, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "platform": self.platform,
            "label": self.label or self.platform.capitalize(),
            "profile_url": self.profile_url,
            "display_order": self.display_order,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class AdminProfile(TimestampMixin, db.Model):
    __tablename__ = "admin_profiles"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    firebase_uid = db.Column(db.String(128), nullable=False, unique=True, index=True)
    email = db.Column(db.String(160), nullable=False, unique=True, index=True)
    display_name = db.Column(db.String(120), nullable=False, default="Administrator")
    avatar_url = db.Column(db.String(1024), nullable=True)
    avatar_cloudinary_public_id = db.Column(db.String(255), nullable=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "firebase_uid": self.firebase_uid,
            "email": self.email,
            "display_name": self.display_name,
            "avatar_url": self.avatar_url or "",
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class ActivityLog(db.Model):
    __tablename__ = "activity_logs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    actor_email = db.Column(db.String(160), nullable=False)
    action = db.Column(db.String(80), nullable=False, index=True)
    entity_type = db.Column(db.String(80), nullable=False, index=True)
    entity_id = db.Column(db.Integer, nullable=True)
    description = db.Column(db.String(500), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "actor_email": self.actor_email,
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "description": self.description,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class LegalDocument(TimestampMixin, db.Model):
    __tablename__ = "legal_documents"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    slug = db.Column(db.String(80), nullable=False, unique=True, index=True)
    title = db.Column(db.String(160), nullable=False)
    content = db.Column(db.Text, nullable=False, default="")
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "slug": self.slug,
            "title": self.title,
            "content": self.content or "",
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
