"""Public website REST API endpoints."""
from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from flask import Blueprint, current_app, request
from sqlalchemy import or_

from app.extensions import db, limiter
from app.models import (
    FAQ,
    GalleryCategory,
    GalleryImage,
    Inquiry,
    InquiryEmailLog,
    LegalDocument,
    Service,
    ServiceCategory,
    SocialMediaAccount,
)
from app.utils.recaptcha_service import verify_recaptcha_token
from app.utils.resend_service import send_inquiry_alert_email
from app.utils.responses import error_response, success_response
from app.utils.validators import (
    ValidationError,
    sanitize_text,
    validate_email,
    validate_phone,
)

public_bp = Blueprint("public", __name__, url_prefix="/api/v1/public")


def _generate_reference_id() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    for _ in range(10):
        suffix = secrets.token_hex(2).upper()
        candidate = f"PD-{date_part}-{suffix}"
        if not Inquiry.query.filter_by(reference_id=candidate).first():
            return candidate
    return f"PD-{date_part}-{secrets.token_hex(3).upper()}"


@public_bp.get("/config")
def get_public_config():
    cfg = current_app.config
    return success_response(
        data={
            "brand": cfg["BUSINESS_BRAND"],
            "business_name": cfg["BUSINESS_NAME"],
            "public_site_url": cfg["PUBLIC_SITE_URL"],
            "doc_email": cfg["DOC_EMAIL"],
            "travel_email": cfg["TRAVEL_EMAIL"],
            "support_email": cfg["SUPPORT_EMAIL"],
            "primary_phone": cfg["PRIMARY_PHONE"],
            "alternate_phone": cfg["ALTERNATE_PHONE"],
            "address": cfg["BUSINESS_ADDRESS"],
            "recaptcha_site_key": cfg["RECAPTCHA_SITE_KEY"],
            "recaptcha_action": cfg["RECAPTCHA_EXPECTED_ACTION"],
            "recaptcha_enabled": bool(cfg["RECAPTCHA_SITE_KEY"] and cfg["RECAPTCHA_SECRET_KEY"]),
        }
    )


@public_bp.get("/firebase-config")
def get_firebase_public_config():
    """Return non-secret Firebase Web SDK config for the admin panel login client."""
    cfg = current_app.config
    configured = bool(cfg["FIREBASE_WEB_API_KEY"] and cfg["FIREBASE_AUTH_DOMAIN"] and cfg["FIREBASE_PROJECT_ID"])
    return success_response(
        data={
            "configured": configured,
            "apiKey": cfg["FIREBASE_WEB_API_KEY"],
            "authDomain": cfg["FIREBASE_AUTH_DOMAIN"],
            "projectId": cfg["FIREBASE_PROJECT_ID"],
            "storageBucket": cfg["FIREBASE_STORAGE_BUCKET"],
            "messagingSenderId": cfg["FIREBASE_MESSAGING_SENDER_ID"],
            "appId": cfg["FIREBASE_APP_ID"],
        }
    )


@public_bp.get("/categories")
def list_public_categories():
    division = request.args.get("division", "").strip().lower()
    include_services = request.args.get("include_services", "false").lower() == "true"

    query = ServiceCategory.query.filter_by(is_active=True)
    if division in {"document", "travel"}:
        query = query.filter_by(division=division)

    categories = query.order_by(ServiceCategory.display_order.asc(), ServiceCategory.id.asc()).all()
    items = []
    for cat in categories:
        d = cat.to_dict(include_services=False)
        if include_services:
            active_services = (
                Service.query.filter_by(category_id=cat.id, is_active=True)
                .order_by(Service.display_order.asc(), Service.id.asc())
                .all()
            )
            d["services"] = [s.to_dict() for s in active_services]
        items.append(d)

    return success_response(data=items)


@public_bp.get("/services")
def list_public_services():
    division = request.args.get("division", "").strip().lower()
    category_id = request.args.get("category_id", type=int)
    category_slug = request.args.get("category_slug", "").strip().lower()
    featured = request.args.get("featured", "").strip().lower()
    search = sanitize_text(request.args.get("search"), max_length=120)
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", default=50, type=int)))

    query = Service.query.join(ServiceCategory).filter(
        Service.is_active.is_(True),
        ServiceCategory.is_active.is_(True),
    )

    if division in {"document", "travel"}:
        query = query.filter(Service.division == division)
    if category_id:
        query = query.filter(Service.category_id == category_id)
    if category_slug:
        query = query.filter(ServiceCategory.slug == category_slug)
    if featured == "true":
        query = query.filter(Service.is_featured.is_(True))
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            or_(
                Service.name.ilike(like_term),
                Service.short_description.ilike(like_term),
            )
        )

    pagination = query.order_by(Service.display_order.asc(), Service.id.asc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return success_response(
        data=[s.to_dict() for s in pagination.items],
        meta={
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total": pagination.total,
            "pages": pagination.pages,
        },
    )


@public_bp.get("/gallery/categories")
def list_public_gallery_categories():
    categories = (
        GalleryCategory.query.filter_by(is_active=True)
        .order_by(GalleryCategory.display_order.asc(), GalleryCategory.id.asc())
        .all()
    )
    return success_response(data=[c.to_dict() for c in categories])


@public_bp.get("/gallery")
def list_public_gallery_images():
    category_id = request.args.get("category_id", type=int)
    category_slug = request.args.get("category_slug", "").strip().lower()
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(48, max(1, request.args.get("per_page", default=8, type=int)))

    query = GalleryImage.query.join(GalleryCategory).filter(
        GalleryImage.is_active.is_(True),
        GalleryCategory.is_active.is_(True),
    )

    if category_id:
        query = query.filter(GalleryImage.category_id == category_id)
    if category_slug:
        query = query.filter(GalleryCategory.slug == category_slug)

    pagination = query.order_by(GalleryImage.display_order.asc(), GalleryImage.id.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return success_response(
        data=[img.to_dict() for img in pagination.items],
        meta={
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total": pagination.total,
            "pages": pagination.pages,
            "has_next": pagination.has_next,
        },
    )


@public_bp.get("/faqs")
def list_public_faqs():
    page_type = request.args.get("page_type", "home").strip().lower()
    if page_type not in {"home", "contact"}:
        return error_response("Invalid page_type. Must be 'home' or 'contact'.", status_code=400)

    faqs = (
        FAQ.query.filter_by(page_type=page_type, is_active=True)
        .order_by(FAQ.display_order.asc(), FAQ.id.asc())
        .all()
    )
    return success_response(data=[f.to_dict() for f in faqs])


@public_bp.get("/social-links")
def list_public_social_links():
    accounts = (
        SocialMediaAccount.query.filter_by(is_active=True)
        .order_by(SocialMediaAccount.display_order.asc(), SocialMediaAccount.id.asc())
        .all()
    )
    return success_response(data=[a.to_dict() for a in accounts])


@public_bp.get("/legal-documents")
def list_public_legal_documents():
    docs = (
        LegalDocument.query.filter_by(is_active=True)
        .order_by(LegalDocument.id.asc())
        .all()
    )
    return success_response(
        data=[{"slug": d.slug, "title": d.title, "updated_at": d.updated_at.isoformat() if d.updated_at else None} for d in docs]
    )


@public_bp.get("/legal-documents/<string:slug>")
def get_public_legal_document(slug: str):
    doc = LegalDocument.query.filter_by(slug=slug.strip().lower(), is_active=True).first()
    if not doc:
        return error_response("Legal document not found.", status_code=404)
    return success_response(data=doc.to_dict())


@public_bp.post("/inquiries")
@limiter.limit(lambda: current_app.config["INQUIRY_RATE_LIMIT"])
def submit_inquiry():
    payload = request.get_json(silent=True) or {}

    try:
        full_name = sanitize_text(payload.get("full_name"), max_length=120)
        if len(full_name) < 2:
            raise ValidationError("Please enter your full name.")

        mobile_number = validate_phone(payload.get("mobile_number"))
        email = validate_email(payload.get("email"), required=False)

        division = sanitize_text(payload.get("division"), max_length=20).lower()
        if division not in {"document", "travel"}:
            raise ValidationError("Please select a valid business division (Document or Travel).")

        category_id = payload.get("category_id")
        category_name = sanitize_text(payload.get("category_name"), max_length=140)
        resolved_category_id = None
        if category_id not in (None, "", 0, "0"):
            try:
                cat = db.session.get(ServiceCategory, int(category_id))
            except (TypeError, ValueError):
                cat = None
            if cat and cat.is_active and cat.division == division:
                resolved_category_id = cat.id
                category_name = cat.name
        if not category_name:
            raise ValidationError("Please select a service category.")

        service_id = payload.get("service_id")
        service_name = sanitize_text(payload.get("service_name"), max_length=180)
        resolved_service_id = None
        if service_id not in (None, "", 0, "0"):
            try:
                svc = db.session.get(Service, int(service_id))
            except (TypeError, ValueError):
                svc = None
            if svc and svc.is_active and svc.division == division:
                resolved_service_id = svc.id
                service_name = svc.name

        subject = sanitize_text(payload.get("subject"), max_length=200)
        if not subject:
            subject = f"{category_name} Inquiry"

        message = sanitize_text(payload.get("message"), max_length=3000, allow_newlines=True)
        if len(message) < 10:
            raise ValidationError("Please enter a brief description of your requirement (at least 10 characters).")

        consent_data = bool(payload.get("consent_data"))
        consent_age = bool(payload.get("consent_age"))
        consent_privacy = bool(payload.get("consent_privacy"))
        if not (consent_data and consent_age and consent_privacy):
            raise ValidationError(
                "Please confirm the data accuracy declaration, 18+ age declaration, and Privacy Policy acceptance before submitting."
            )
    except ValidationError as exc:
        return error_response(str(exc), status_code=400)

    # Verify Google reCAPTCHA v3 server-side
    recaptcha_token = payload.get("recaptcha_token")
    client_ip = request.headers.get("X-Forwarded-For", request.remote_addr or "").split(",")[0].strip()
    verified, score, recaptcha_err = verify_recaptcha_token(recaptcha_token, remote_ip=client_ip)
    if not verified:
        return error_response(recaptcha_err, status_code=400)

    # Duplicate submission guard within 60 seconds
    cutoff = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(seconds=60)
    duplicate = Inquiry.query.filter(
        Inquiry.mobile_number == mobile_number,
        Inquiry.message == message,
        Inquiry.created_at >= cutoff,
    ).first()
    if duplicate:
        return error_response(
            "An identical inquiry was just submitted. Please wait a moment before submitting again.",
            status_code=429,
        )

    reference_id = _generate_reference_id()
    inquiry = Inquiry(
        reference_id=reference_id,
        full_name=full_name,
        mobile_number=mobile_number,
        email=email or None,
        division=division,
        category_id=resolved_category_id,
        category_name=category_name,
        service_id=resolved_service_id,
        service_name=service_name or None,
        subject=subject,
        message=message,
        status="new",
        recaptcha_score=score,
        consent_data=consent_data,
        consent_age=consent_age,
        consent_privacy=consent_privacy,
        ip_address=client_ip[:64] if client_ip else None,
        user_agent=sanitize_text(request.headers.get("User-Agent", ""), max_length=255),
    )

    try:
        db.session.add(inquiry)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return error_response("Unable to save your inquiry right now. Please call us directly.", status_code=500)

    # Send Resend inquiry alert without losing the saved inquiry if email fails
    delivery_status, msg_id, err_msg = send_inquiry_alert_email(inquiry)
    try:
        email_log = InquiryEmailLog(
            inquiry_id=inquiry.id,
            sender_email=current_app.config["RESEND_SENDER_EMAIL"],
            recipient_email=current_app.config["INQUIRY_ALERT_RECIPIENT"],
            status=delivery_status,
            provider_message_id=msg_id,
            error_message=err_msg,
        )
        db.session.add(email_log)
        db.session.commit()
    except Exception:
        db.session.rollback()

    return success_response(
        data={
            "reference_id": inquiry.reference_id,
            "division": inquiry.division,
            "category_name": inquiry.category_name,
            "created_at": inquiry.created_at.isoformat() if inquiry.created_at else None,
        },
        message="Thank you! Your inquiry has been received. Our team will contact you shortly.",
        status_code=201,
    )
