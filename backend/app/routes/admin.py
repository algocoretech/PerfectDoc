"""Protected Admin Panel REST API endpoints."""
from __future__ import annotations

from datetime import datetime

from flask import Blueprint, current_app, g, request
from sqlalchemy import func, or_

from app.extensions import db, limiter
from app.models import (
    FAQ,
    ActivityLog,
    AdminProfile,
    GalleryCategory,
    GalleryImage,
    Inquiry,
    LegalDocument,
    Service,
    ServiceCategory,
    SocialMediaAccount,
)
from app.utils.auth import require_admin_auth
from app.utils.cloudinary_service import (
    CloudinaryError,
    delete_cloudinary_asset,
    upload_image_bytes,
)
from app.utils.responses import error_response, success_response
from app.utils.validators import (
    ValidationError,
    sanitize_legal_content,
    sanitize_text,
    slugify,
    validate_external_image_url,
    validate_public_http_url,
    validate_uploaded_image,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/v1/admin")

VALID_DIVISIONS = {"document", "travel"}
VALID_INQUIRY_STATUSES = {"new", "in_progress", "resolved", "closed"}
VALID_FAQ_PAGES = {"home", "contact"}
VALID_SOCIAL_PLATFORMS = {
    "facebook",
    "instagram",
    "youtube",
    "whatsapp",
    "linkedin",
    "x",
    "telegram",
    "other",
}


def _log_activity(action: str, entity_type: str, entity_id: int | None, description: str) -> None:
    try:
        log = ActivityLog(
            actor_email=getattr(g, "admin_email", "admin@perfectdoc.in") or "admin@perfectdoc.in",
            action=action[:80],
            entity_type=entity_type[:80],
            entity_id=entity_id,
            description=description[:500],
        )
        db.session.add(log)
        db.session.commit()
    except Exception:
        db.session.rollback()


def _parse_bool_flag(val, default: bool = True) -> bool:
    if isinstance(val, bool):
        return val
    if val is None:
        return default
    if isinstance(val, (int, float)):
        return bool(val)
    return str(val).strip().lower() in {"1", "true", "yes", "on", "active"}


def _unique_slug(model_cls, base_name: str, exclude_id: int | None = None) -> str:
    base = slugify(base_name)
    candidate = base
    idx = 2
    while True:
        q = model_cls.query.filter_by(slug=candidate)
        if exclude_id is not None:
            q = q.filter(model_cls.id != exclude_id)
        if not q.first():
            return candidate
        candidate = f"{base}-{idx}"
        idx += 1


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------

@admin_bp.get("/dashboard")
@require_admin_auth
@limiter.limit(lambda: current_app.config["ADMIN_RATE_LIMIT"])
def get_dashboard_overview():
    total_inquiries = db.session.query(func.count(Inquiry.id)).scalar() or 0
    new_inquiries = db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "new").scalar() or 0
    in_progress_inquiries = db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "in_progress").scalar() or 0
    resolved_inquiries = db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "resolved").scalar() or 0
    closed_inquiries = db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "closed").scalar() or 0

    document_categories = db.session.query(func.count(ServiceCategory.id)).filter(ServiceCategory.division == "document").scalar() or 0
    travel_categories = db.session.query(func.count(ServiceCategory.id)).filter(ServiceCategory.division == "travel").scalar() or 0
    active_document_categories = db.session.query(func.count(ServiceCategory.id)).filter(ServiceCategory.division == "document", ServiceCategory.is_active.is_(True)).scalar() or 0
    active_travel_categories = db.session.query(func.count(ServiceCategory.id)).filter(ServiceCategory.division == "travel", ServiceCategory.is_active.is_(True)).scalar() or 0

    document_services = db.session.query(func.count(Service.id)).filter(Service.division == "document").scalar() or 0
    travel_services = db.session.query(func.count(Service.id)).filter(Service.division == "travel").scalar() or 0
    active_document_services = db.session.query(func.count(Service.id)).filter(Service.division == "document", Service.is_active.is_(True)).scalar() or 0
    active_travel_services = db.session.query(func.count(Service.id)).filter(Service.division == "travel", Service.is_active.is_(True)).scalar() or 0

    total_gallery_images = db.session.query(func.count(GalleryImage.id)).scalar() or 0
    active_gallery_images = db.session.query(func.count(GalleryImage.id)).filter(GalleryImage.is_active.is_(True)).scalar() or 0

    recent_inquiries = Inquiry.query.order_by(Inquiry.created_at.desc(), Inquiry.id.desc()).limit(6).all()
    recent_activity = ActivityLog.query.order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc()).limit(8).all()

    return success_response(
        data={
            "stats": {
                "total_inquiries": total_inquiries,
                "new_inquiries": new_inquiries,
                "in_progress_inquiries": in_progress_inquiries,
                "resolved_inquiries": resolved_inquiries,
                "closed_inquiries": closed_inquiries,
                "document_categories": document_categories,
                "travel_categories": travel_categories,
                "active_document_categories": active_document_categories,
                "active_travel_categories": active_travel_categories,
                "active_categories": active_document_categories + active_travel_categories,
                "document_services": document_services,
                "travel_services": travel_services,
                "active_document_services": active_document_services,
                "active_travel_services": active_travel_services,
                "total_services": document_services + travel_services,
                "total_gallery_images": total_gallery_images,
                "active_gallery_images": active_gallery_images,
            },
            "recent_inquiries": [inq.to_dict() for inq in recent_inquiries],
            "recent_activity": [act.to_dict() for act in recent_activity],
        }
    )


# ---------------------------------------------------------------------------
# Service Categories CRUD
# ---------------------------------------------------------------------------

@admin_bp.get("/categories")
@require_admin_auth
def list_admin_categories():
    division = request.args.get("division", "").strip().lower()
    search = sanitize_text(request.args.get("search"), max_length=120)

    query = ServiceCategory.query
    if division in VALID_DIVISIONS:
        query = query.filter(ServiceCategory.division == division)
    if search:
        like_term = f"%{search}%"
        query = query.filter(or_(ServiceCategory.name.ilike(like_term), ServiceCategory.description.ilike(like_term)))

    categories = query.order_by(ServiceCategory.division.asc(), ServiceCategory.display_order.asc(), ServiceCategory.id.asc()).all()
    return success_response(data=[c.to_dict() for c in categories])


@admin_bp.post("/categories")
@require_admin_auth
def create_admin_category():
    payload = request.get_json(silent=True) or {}
    name = sanitize_text(payload.get("name"), max_length=120)
    division = sanitize_text(payload.get("division"), max_length=20).lower()
    description = sanitize_text(payload.get("description"), max_length=2000, allow_newlines=True)
    icon = sanitize_text(payload.get("icon"), max_length=80) or ("description" if division == "document" else "flight")
    display_order = payload.get("display_order", 1)
    is_active = _parse_bool_flag(payload.get("is_active"), True)

    if len(name) < 2:
        return error_response("Category name must be at least 2 characters.", status_code=400)
    if division not in VALID_DIVISIONS:
        return error_response("Division must be 'document' or 'travel'.", status_code=400)
    try:
        display_order = max(1, int(display_order))
    except (TypeError, ValueError):
        return error_response("Display order must be a positive integer.", status_code=400)

    image_url = sanitize_text(payload.get("image_url"), max_length=1024)
    if image_url:
        try:
            image_url = validate_external_image_url(image_url)
        except ValidationError as exc:
            return error_response(str(exc), status_code=400)

    cat = ServiceCategory(
        name=name,
        slug=_unique_slug(ServiceCategory, name),
        division=division,
        description=description,
        icon=icon,
        image_url=image_url or None,
        display_order=display_order,
        is_active=is_active,
    )
    db.session.add(cat)
    db.session.commit()
    _log_activity("create", "service_category", cat.id, f"Created {cat.division} category '{cat.name}'")
    return success_response(data=cat.to_dict(), message="Category created successfully.", status_code=201)


@admin_bp.route("/categories/<int:category_id>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_category(category_id: int):
    cat = db.session.get(ServiceCategory, category_id)
    if not cat:
        return error_response("Category not found.", status_code=404)

    payload = request.get_json(silent=True) or {}
    if "name" in payload:
        name = sanitize_text(payload.get("name"), max_length=120)
        if len(name) < 2:
            return error_response("Category name must be at least 2 characters.", status_code=400)
        cat.name = name
        cat.slug = _unique_slug(ServiceCategory, name, exclude_id=cat.id)

    if "division" in payload:
        division = sanitize_text(payload.get("division"), max_length=20).lower()
        if division not in VALID_DIVISIONS:
            return error_response("Division must be 'document' or 'travel'.", status_code=400)
        cat.division = division
        for svc in cat.services:
            svc.division = division

    if "description" in payload:
        cat.description = sanitize_text(payload.get("description"), max_length=2000, allow_newlines=True)
    if "icon" in payload:
        cat.icon = sanitize_text(payload.get("icon"), max_length=80) or cat.icon
    if "display_order" in payload:
        try:
            cat.display_order = max(1, int(payload.get("display_order")))
        except (TypeError, ValueError):
            return error_response("Display order must be a positive integer.", status_code=400)
    if "is_active" in payload:
        cat.is_active = _parse_bool_flag(payload.get("is_active"), cat.is_active)
    if "image_url" in payload:
        image_url = sanitize_text(payload.get("image_url"), max_length=1024)
        if image_url:
            try:
                cat.image_url = validate_external_image_url(image_url)
            except ValidationError as exc:
                return error_response(str(exc), status_code=400)
        else:
            cat.image_url = None

    db.session.commit()
    _log_activity("update", "service_category", cat.id, f"Updated category '{cat.name}'")
    return success_response(data=cat.to_dict(), message="Category updated successfully.")


@admin_bp.delete("/categories/<int:category_id>")
@require_admin_auth
def delete_admin_category(category_id: int):
    cat = db.session.get(ServiceCategory, category_id)
    if not cat:
        return error_response("Category not found.", status_code=404)
    cat_name = cat.name
    db.session.delete(cat)
    db.session.commit()
    _log_activity("delete", "service_category", category_id, f"Deleted category '{cat_name}'")
    return success_response(message="Category and its associated services deleted.")


# ---------------------------------------------------------------------------
# Individual Services CRUD
# ---------------------------------------------------------------------------

@admin_bp.get("/services")
@require_admin_auth
def list_admin_services():
    division = request.args.get("division", "").strip().lower()
    category_id = request.args.get("category_id", type=int)
    search = sanitize_text(request.args.get("search"), max_length=120)

    query = Service.query.join(ServiceCategory)
    if division in VALID_DIVISIONS:
        query = query.filter(Service.division == division)
    if category_id:
        query = query.filter(Service.category_id == category_id)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            or_(
                Service.name.ilike(like_term),
                Service.short_description.ilike(like_term),
                ServiceCategory.name.ilike(like_term),
            )
        )

    services = query.order_by(Service.division.asc(), Service.display_order.asc(), Service.id.asc()).all()
    return success_response(data=[s.to_dict() for s in services])


@admin_bp.post("/services")
@require_admin_auth
def create_admin_service():
    payload = request.get_json(silent=True) or {}
    name = sanitize_text(payload.get("name"), max_length=160)
    category_id = payload.get("category_id")
    short_desc = sanitize_text(payload.get("short_description"), max_length=500)
    detailed_desc = sanitize_text(payload.get("detailed_description"), max_length=4000, allow_newlines=True)
    icon = sanitize_text(payload.get("icon"), max_length=80) or "task_alt"
    display_order = payload.get("display_order", 1)
    is_active = _parse_bool_flag(payload.get("is_active"), True)
    is_featured = _parse_bool_flag(payload.get("is_featured"), False)

    if len(name) < 2:
        return error_response("Service name must be at least 2 characters.", status_code=400)
    try:
        cat = db.session.get(ServiceCategory, int(category_id))
    except (TypeError, ValueError):
        cat = None
    if not cat:
        return error_response("Please select a valid service category.", status_code=400)
    try:
        display_order = max(1, int(display_order))
    except (TypeError, ValueError):
        return error_response("Display order must be a positive integer.", status_code=400)

    image_url = sanitize_text(payload.get("image_url"), max_length=1024)
    if image_url:
        try:
            image_url = validate_external_image_url(image_url)
        except ValidationError as exc:
            return error_response(str(exc), status_code=400)

    svc = Service(
        category_id=cat.id,
        division=cat.division,
        name=name,
        slug=_unique_slug(Service, name),
        short_description=short_desc,
        detailed_description=detailed_desc,
        icon=icon,
        image_url=image_url or None,
        display_order=display_order,
        is_active=is_active,
        is_featured=is_featured,
    )
    db.session.add(svc)
    db.session.commit()
    _log_activity("create", "service", svc.id, f"Created service '{svc.name}' under '{cat.name}'")
    return success_response(data=svc.to_dict(), message="Service created successfully.", status_code=201)


@admin_bp.route("/services/<int:service_id>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_service(service_id: int):
    svc = db.session.get(Service, service_id)
    if not svc:
        return error_response("Service not found.", status_code=404)

    payload = request.get_json(silent=True) or {}
    if "category_id" in payload:
        try:
            cat = db.session.get(ServiceCategory, int(payload.get("category_id")))
        except (TypeError, ValueError):
            cat = None
        if not cat:
            return error_response("Please select a valid service category.", status_code=400)
        svc.category_id = cat.id
        svc.division = cat.division

    if "name" in payload:
        name = sanitize_text(payload.get("name"), max_length=160)
        if len(name) < 2:
            return error_response("Service name must be at least 2 characters.", status_code=400)
        svc.name = name
        svc.slug = _unique_slug(Service, name, exclude_id=svc.id)

    if "short_description" in payload:
        svc.short_description = sanitize_text(payload.get("short_description"), max_length=500)
    if "detailed_description" in payload:
        svc.detailed_description = sanitize_text(payload.get("detailed_description"), max_length=4000, allow_newlines=True)
    if "icon" in payload:
        svc.icon = sanitize_text(payload.get("icon"), max_length=80) or svc.icon
    if "display_order" in payload:
        try:
            svc.display_order = max(1, int(payload.get("display_order")))
        except (TypeError, ValueError):
            return error_response("Display order must be a positive integer.", status_code=400)
    if "is_active" in payload:
        svc.is_active = _parse_bool_flag(payload.get("is_active"), svc.is_active)
    if "is_featured" in payload:
        svc.is_featured = _parse_bool_flag(payload.get("is_featured"), svc.is_featured)
    if "image_url" in payload:
        image_url = sanitize_text(payload.get("image_url"), max_length=1024)
        if image_url:
            try:
                svc.image_url = validate_external_image_url(image_url)
            except ValidationError as exc:
                return error_response(str(exc), status_code=400)
        else:
            svc.image_url = None

    db.session.commit()
    _log_activity("update", "service", svc.id, f"Updated service '{svc.name}'")
    return success_response(data=svc.to_dict(), message="Service updated successfully.")


@admin_bp.delete("/services/<int:service_id>")
@require_admin_auth
def delete_admin_service(service_id: int):
    svc = db.session.get(Service, service_id)
    if not svc:
        return error_response("Service not found.", status_code=404)
    svc_name = svc.name
    db.session.delete(svc)
    db.session.commit()
    _log_activity("delete", "service", service_id, f"Deleted service '{svc_name}'")
    return success_response(message="Service deleted successfully.")


# ---------------------------------------------------------------------------
# Inquiry Management
# ---------------------------------------------------------------------------

@admin_bp.get("/inquiries")
@require_admin_auth
def list_admin_inquiries():
    search = sanitize_text(request.args.get("search"), max_length=120)
    division = request.args.get("division", "").strip().lower()
    category_id = request.args.get("category_id", type=int)
    status = request.args.get("status", "").strip().lower()
    start_date = request.args.get("start_date", "").strip()
    end_date = request.args.get("end_date", "").strip()
    sort_by = request.args.get("sort_by", "created_at").strip().lower()
    sort_dir = request.args.get("sort_dir", "desc").strip().lower()
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", default=10, type=int)))

    query = Inquiry.query

    if search:
        like_term = f"%{search}%"
        query = query.filter(
            or_(
                Inquiry.reference_id.ilike(like_term),
                Inquiry.full_name.ilike(like_term),
                Inquiry.mobile_number.ilike(like_term),
                Inquiry.email.ilike(like_term),
            )
        )
    if division in VALID_DIVISIONS:
        query = query.filter(Inquiry.division == division)
    if category_id:
        query = query.filter(Inquiry.category_id == category_id)
    if status in VALID_INQUIRY_STATUSES:
        query = query.filter(Inquiry.status == status)
    if start_date:
        try:
            dt_start = datetime.strptime(start_date, "%Y-%m-%d")
            query = query.filter(Inquiry.created_at >= dt_start)
        except ValueError:
            return error_response("Invalid start_date format. Use YYYY-MM-DD.", status_code=400)
    if end_date:
        try:
            dt_end = datetime.strptime(end_date, "%Y-%m-%d").replace(hour=23, minute=59, second=59)
            query = query.filter(Inquiry.created_at <= dt_end)
        except ValueError:
            return error_response("Invalid end_date format. Use YYYY-MM-DD.", status_code=400)

    sort_col = {
        "reference_id": Inquiry.reference_id,
        "full_name": Inquiry.full_name,
        "created_at": Inquiry.created_at,
        "status": Inquiry.status,
    }.get(sort_by, Inquiry.created_at)

    order_expr = sort_col.asc() if sort_dir == "asc" else sort_col.desc()
    pagination = query.order_by(order_expr, Inquiry.id.desc()).paginate(page=page, per_page=per_page, error_out=False)

    # Summary counts across all inquiries
    counts = {
        "total": db.session.query(func.count(Inquiry.id)).scalar() or 0,
        "new": db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "new").scalar() or 0,
        "in_progress": db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "in_progress").scalar() or 0,
        "resolved": db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "resolved").scalar() or 0,
        "closed": db.session.query(func.count(Inquiry.id)).filter(Inquiry.status == "closed").scalar() or 0,
    }

    return success_response(
        data=[inq.to_dict() for inq in pagination.items],
        meta={
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total": pagination.total,
            "pages": pagination.pages,
            "counts": counts,
        },
    )


@admin_bp.get("/inquiries/<int:inquiry_id>")
@require_admin_auth
def get_admin_inquiry(inquiry_id: int):
    inq = db.session.get(Inquiry, inquiry_id)
    if not inq:
        return error_response("Inquiry not found.", status_code=404)
    return success_response(data=inq.to_dict(include_logs=True))


@admin_bp.patch("/inquiries/<int:inquiry_id>/status")
@require_admin_auth
def update_admin_inquiry_status(inquiry_id: int):
    inq = db.session.get(Inquiry, inquiry_id)
    if not inq:
        return error_response("Inquiry not found.", status_code=404)

    payload = request.get_json(silent=True) or {}
    new_status = sanitize_text(payload.get("status"), max_length=20).lower()
    if new_status not in VALID_INQUIRY_STATUSES:
        return error_response("Status must be one of: new, in_progress, resolved, closed.", status_code=400)

    old_status = inq.status
    inq.status = new_status
    db.session.commit()
    _log_activity(
        "status_update",
        "inquiry",
        inq.id,
        f"Updated inquiry {inq.reference_id} status from '{old_status}' to '{new_status}'",
    )
    return success_response(data=inq.to_dict(include_logs=True), message="Inquiry status updated.")


# ---------------------------------------------------------------------------
# Gallery Categories & Images Management
# ---------------------------------------------------------------------------

@admin_bp.get("/gallery/categories")
@require_admin_auth
def list_admin_gallery_categories():
    cats = GalleryCategory.query.order_by(GalleryCategory.display_order.asc(), GalleryCategory.id.asc()).all()
    return success_response(data=[c.to_dict() for c in cats])


@admin_bp.post("/gallery/categories")
@require_admin_auth
def create_admin_gallery_category():
    payload = request.get_json(silent=True) or {}
    name = sanitize_text(payload.get("name"), max_length=120)
    description = sanitize_text(payload.get("description"), max_length=1000, allow_newlines=True)
    display_order = payload.get("display_order", 1)
    is_active = _parse_bool_flag(payload.get("is_active"), True)

    if len(name) < 2:
        return error_response("Gallery category name must be at least 2 characters.", status_code=400)
    try:
        display_order = max(1, int(display_order))
    except (TypeError, ValueError):
        return error_response("Display order must be a positive integer.", status_code=400)

    cat = GalleryCategory(
        name=name,
        slug=_unique_slug(GalleryCategory, name),
        description=description,
        display_order=display_order,
        is_active=is_active,
    )
    db.session.add(cat)
    db.session.commit()
    _log_activity("create", "gallery_category", cat.id, f"Created gallery category '{cat.name}'")
    return success_response(data=cat.to_dict(), message="Gallery category created.", status_code=201)


@admin_bp.route("/gallery/categories/<int:cat_id>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_gallery_category(cat_id: int):
    cat = db.session.get(GalleryCategory, cat_id)
    if not cat:
        return error_response("Gallery category not found.", status_code=404)

    payload = request.get_json(silent=True) or {}
    if "name" in payload:
        name = sanitize_text(payload.get("name"), max_length=120)
        if len(name) < 2:
            return error_response("Gallery category name must be at least 2 characters.", status_code=400)
        cat.name = name
        cat.slug = _unique_slug(GalleryCategory, name, exclude_id=cat.id)
    if "description" in payload:
        cat.description = sanitize_text(payload.get("description"), max_length=1000, allow_newlines=True)
    if "display_order" in payload:
        try:
            cat.display_order = max(1, int(payload.get("display_order")))
        except (TypeError, ValueError):
            return error_response("Display order must be a positive integer.", status_code=400)
    if "is_active" in payload:
        cat.is_active = _parse_bool_flag(payload.get("is_active"), cat.is_active)

    db.session.commit()
    _log_activity("update", "gallery_category", cat.id, f"Updated gallery category '{cat.name}'")
    return success_response(data=cat.to_dict(), message="Gallery category updated.")


@admin_bp.delete("/gallery/categories/<int:cat_id>")
@require_admin_auth
def delete_admin_gallery_category(cat_id: int):
    cat = db.session.get(GalleryCategory, cat_id)
    if not cat:
        return error_response("Gallery category not found.", status_code=404)

    # Delete associated Cloudinary assets before cascade deletion
    for img in cat.images:
        if img.source_type == "cloudinary" and img.cloudinary_public_id:
            delete_cloudinary_asset(img.cloudinary_public_id)

    cat_name = cat.name
    db.session.delete(cat)
    db.session.commit()
    _log_activity("delete", "gallery_category", cat_id, f"Deleted gallery category '{cat_name}'")
    return success_response(message="Gallery category deleted.")


@admin_bp.get("/gallery/images")
@require_admin_auth
def list_admin_gallery_images():
    search = sanitize_text(request.args.get("search"), max_length=120)
    category_id = request.args.get("category_id", type=int)
    status = request.args.get("status", "").strip().lower()
    sort_by = request.args.get("sort_by", "display_order").strip().lower()
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(60, max(1, request.args.get("per_page", default=24, type=int)))

    query = GalleryImage.query.join(GalleryCategory)
    if search:
        like_term = f"%{search}%"
        query = query.filter(or_(GalleryImage.title.ilike(like_term), GalleryImage.description.ilike(like_term)))
    if category_id:
        query = query.filter(GalleryImage.category_id == category_id)
    if status == "active":
        query = query.filter(GalleryImage.is_active.is_(True))
    elif status == "inactive":
        query = query.filter(GalleryImage.is_active.is_(False))

    order_expr = (
        GalleryImage.created_at.desc()
        if sort_by == "newest"
        else GalleryImage.display_order.asc()
    )
    pagination = query.order_by(order_expr, GalleryImage.id.desc()).paginate(page=page, per_page=per_page, error_out=False)

    counts = {
        "total": db.session.query(func.count(GalleryImage.id)).scalar() or 0,
        "active": db.session.query(func.count(GalleryImage.id)).filter(GalleryImage.is_active.is_(True)).scalar() or 0,
        "inactive": db.session.query(func.count(GalleryImage.id)).filter(GalleryImage.is_active.is_(False)).scalar() or 0,
        "categories": db.session.query(func.count(GalleryCategory.id)).scalar() or 0,
    }

    return success_response(
        data=[img.to_dict() for img in pagination.items],
        meta={
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total": pagination.total,
            "pages": pagination.pages,
            "counts": counts,
        },
    )


@admin_bp.post("/gallery/images")
@require_admin_auth
def create_admin_gallery_image():
    # Supports both multipart/form-data (file upload or form fields) and application/json (external URL)
    if request.content_type and "multipart/form-data" in request.content_type:
        data = request.form
        file_obj = request.files.get("image")
    else:
        data = request.get_json(silent=True) or {}
        file_obj = None

    try:
        cat_id = int(data.get("category_id"))
        cat = db.session.get(GalleryCategory, cat_id)
    except (TypeError, ValueError):
        cat = None
    if not cat:
        return error_response("Please select a valid gallery category.", status_code=400)

    title = sanitize_text(data.get("title"), max_length=160)
    description = sanitize_text(data.get("description"), max_length=1500, allow_newlines=True)
    is_active = _parse_bool_flag(data.get("is_active"), True)
    try:
        display_order = max(1, int(data.get("display_order", 1)))
    except (TypeError, ValueError):
        return error_response("Display order must be a positive integer.", status_code=400)

    external_url = sanitize_text(data.get("image_url"), max_length=1024)

    if file_obj and file_obj.filename:
        raw_bytes = file_obj.read()
        try:
            _, mime_type, size_bytes = validate_uploaded_image(
                raw_bytes, max_bytes=current_app.config["MAX_IMAGE_UPLOAD_BYTES"]
            )
            uploaded = upload_image_bytes(
                raw_bytes, folder=current_app.config["CLOUDINARY_GALLERY_FOLDER"]
            )
        except ValidationError as exc:
            return error_response(str(exc), status_code=400)
        except CloudinaryError as exc:
            return error_response(str(exc), status_code=503)

        source_type = "cloudinary"
        image_url = uploaded["url"]
        public_id = uploaded["public_id"]
    elif external_url:
        try:
            image_url = validate_external_image_url(external_url)
        except ValidationError as exc:
            return error_response(str(exc), status_code=400)
        source_type = "external_url"
        public_id = None
        mime_type = None
        size_bytes = None
    else:
        return error_response("Please upload an image file or provide a valid external image URL.", status_code=400)

    img = GalleryImage(
        category_id=cat.id,
        title=title or cat.name,
        description=description,
        source_type=source_type,
        image_url=image_url,
        cloudinary_public_id=public_id,
        mime_type=mime_type,
        file_size_bytes=size_bytes,
        display_order=display_order,
        is_active=is_active,
    )
    db.session.add(img)
    db.session.commit()
    _log_activity("create", "gallery_image", img.id, f"Added gallery image '{img.title}' ({source_type})")
    return success_response(data=img.to_dict(), message="Gallery image added successfully.", status_code=201)


@admin_bp.route("/gallery/images/<int:image_id>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_gallery_image(image_id: int):
    img = db.session.get(GalleryImage, image_id)
    if not img:
        return error_response("Gallery image not found.", status_code=404)

    if request.content_type and "multipart/form-data" in request.content_type:
        data = request.form
        file_obj = request.files.get("image")
    else:
        data = request.get_json(silent=True) or {}
        file_obj = None

    if "category_id" in data:
        try:
            cat = db.session.get(GalleryCategory, int(data.get("category_id")))
        except (TypeError, ValueError):
            cat = None
        if not cat:
            return error_response("Please select a valid gallery category.", status_code=400)
        img.category_id = cat.id

    if "title" in data:
        img.title = sanitize_text(data.get("title"), max_length=160)
    if "description" in data:
        img.description = sanitize_text(data.get("description"), max_length=1500, allow_newlines=True)
    if "display_order" in data:
        try:
            img.display_order = max(1, int(data.get("display_order")))
        except (TypeError, ValueError):
            return error_response("Display order must be a positive integer.", status_code=400)
    if "is_active" in data:
        img.is_active = _parse_bool_flag(data.get("is_active"), img.is_active)

    if file_obj and file_obj.filename:
        raw_bytes = file_obj.read()
        try:
            _, mime_type, size_bytes = validate_uploaded_image(
                raw_bytes, max_bytes=current_app.config["MAX_IMAGE_UPLOAD_BYTES"]
            )
            uploaded = upload_image_bytes(
                raw_bytes, folder=current_app.config["CLOUDINARY_GALLERY_FOLDER"]
            )
        except ValidationError as exc:
            return error_response(str(exc), status_code=400)
        except CloudinaryError as exc:
            return error_response(str(exc), status_code=503)

        old_public_id = img.cloudinary_public_id if img.source_type == "cloudinary" else None
        img.source_type = "cloudinary"
        img.image_url = uploaded["url"]
        img.cloudinary_public_id = uploaded["public_id"]
        img.mime_type = mime_type
        img.file_size_bytes = size_bytes
        if old_public_id:
            delete_cloudinary_asset(old_public_id)
    elif "image_url" in data and sanitize_text(data.get("image_url"), max_length=1024):
        new_url = sanitize_text(data.get("image_url"), max_length=1024)
        if new_url != img.image_url:
            try:
                validated_url = validate_external_image_url(new_url)
            except ValidationError as exc:
                return error_response(str(exc), status_code=400)
            old_public_id = img.cloudinary_public_id if img.source_type == "cloudinary" else None
            img.source_type = "external_url"
            img.image_url = validated_url
            img.cloudinary_public_id = None
            img.mime_type = None
            img.file_size_bytes = None
            if old_public_id:
                delete_cloudinary_asset(old_public_id)

    db.session.commit()
    _log_activity("update", "gallery_image", img.id, f"Updated gallery image '{img.title}'")
    return success_response(data=img.to_dict(), message="Gallery image updated.")


@admin_bp.delete("/gallery/images/<int:image_id>")
@require_admin_auth
def delete_admin_gallery_image(image_id: int):
    img = db.session.get(GalleryImage, image_id)
    if not img:
        return error_response("Gallery image not found.", status_code=404)

    # Delete from Cloudinary ONLY when image was uploaded to Cloudinary
    if img.source_type == "cloudinary" and img.cloudinary_public_id:
        delete_cloudinary_asset(img.cloudinary_public_id)

    img_title = img.title
    db.session.delete(img)
    db.session.commit()
    _log_activity("delete", "gallery_image", image_id, f"Deleted gallery image '{img_title}'")
    return success_response(message="Gallery image deleted.")


# ---------------------------------------------------------------------------
# Home & Contact FAQ Management
# ---------------------------------------------------------------------------

@admin_bp.get("/faqs")
@require_admin_auth
def list_admin_faqs():
    page_type = request.args.get("page_type", "").strip().lower()
    if page_type not in VALID_FAQ_PAGES:
        return error_response("page_type query parameter must be 'home' or 'contact'.", status_code=400)

    search = sanitize_text(request.args.get("search"), max_length=160)
    status = request.args.get("status", "").strip().lower()
    sort_dir = request.args.get("sort_dir", "asc").strip().lower()
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", default=10, type=int)))

    query = FAQ.query.filter(FAQ.page_type == page_type)
    if search:
        like_term = f"%{search}%"
        query = query.filter(or_(FAQ.question.ilike(like_term), FAQ.answer.ilike(like_term)))
    if status == "active":
        query = query.filter(FAQ.is_active.is_(True))
    elif status == "inactive":
        query = query.filter(FAQ.is_active.is_(False))

    order_expr = FAQ.display_order.desc() if sort_dir == "desc" else FAQ.display_order.asc()
    pagination = query.order_by(order_expr, FAQ.id.asc()).paginate(page=page, per_page=per_page, error_out=False)

    counts = {
        "total": db.session.query(func.count(FAQ.id)).filter(FAQ.page_type == page_type).scalar() or 0,
        "active": db.session.query(func.count(FAQ.id)).filter(FAQ.page_type == page_type, FAQ.is_active.is_(True)).scalar() or 0,
        "inactive": db.session.query(func.count(FAQ.id)).filter(FAQ.page_type == page_type, FAQ.is_active.is_(False)).scalar() or 0,
    }

    return success_response(
        data=[f.to_dict() for f in pagination.items],
        meta={
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total": pagination.total,
            "pages": pagination.pages,
            "counts": counts,
        },
    )


@admin_bp.post("/faqs")
@require_admin_auth
def create_admin_faq():
    payload = request.get_json(silent=True) or {}
    page_type = sanitize_text(payload.get("page_type"), max_length=20).lower()
    question = sanitize_text(payload.get("question"), max_length=500)
    answer = sanitize_text(payload.get("answer"), max_length=4000, allow_newlines=True)
    is_active = _parse_bool_flag(payload.get("is_active"), True)

    if page_type not in VALID_FAQ_PAGES:
        return error_response("page_type must be 'home' or 'contact'.", status_code=400)
    if len(question) < 5:
        return error_response("Question must be at least 5 characters.", status_code=400)
    if len(answer) < 5:
        return error_response("Answer must be at least 5 characters.", status_code=400)
    try:
        display_order = max(1, int(payload.get("display_order", 1)))
    except (TypeError, ValueError):
        return error_response("Display order must be a positive integer.", status_code=400)

    faq = FAQ(
        page_type=page_type,
        question=question,
        answer=answer,
        display_order=display_order,
        is_active=is_active,
    )
    db.session.add(faq)
    db.session.commit()
    _log_activity("create", "faq", faq.id, f"Added {page_type} FAQ: '{question[:60]}'")
    return success_response(data=faq.to_dict(), message="FAQ created successfully.", status_code=201)


@admin_bp.route("/faqs/<int:faq_id>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_faq(faq_id: int):
    faq = db.session.get(FAQ, faq_id)
    if not faq:
        return error_response("FAQ not found.", status_code=404)

    payload = request.get_json(silent=True) or {}
    if "question" in payload:
        question = sanitize_text(payload.get("question"), max_length=500)
        if len(question) < 5:
            return error_response("Question must be at least 5 characters.", status_code=400)
        faq.question = question
    if "answer" in payload:
        answer = sanitize_text(payload.get("answer"), max_length=4000, allow_newlines=True)
        if len(answer) < 5:
            return error_response("Answer must be at least 5 characters.", status_code=400)
        faq.answer = answer
    if "display_order" in payload:
        try:
            faq.display_order = max(1, int(payload.get("display_order")))
        except (TypeError, ValueError):
            return error_response("Display order must be a positive integer.", status_code=400)
    if "is_active" in payload:
        faq.is_active = _parse_bool_flag(payload.get("is_active"), faq.is_active)

    db.session.commit()
    _log_activity("update", "faq", faq.id, f"Updated {faq.page_type} FAQ #{faq.id}")
    return success_response(data=faq.to_dict(), message="FAQ updated successfully.")


@admin_bp.delete("/faqs/<int:faq_id>")
@require_admin_auth
def delete_admin_faq(faq_id: int):
    faq = db.session.get(FAQ, faq_id)
    if not faq:
        return error_response("FAQ not found.", status_code=404)
    page_type = faq.page_type
    db.session.delete(faq)
    db.session.commit()
    _log_activity("delete", "faq", faq_id, f"Deleted {page_type} FAQ #{faq_id}")
    return success_response(message="FAQ deleted successfully.")


# ---------------------------------------------------------------------------
# Social Media Management
# ---------------------------------------------------------------------------

@admin_bp.get("/social-links")
@require_admin_auth
def list_admin_social_links():
    search = sanitize_text(request.args.get("search"), max_length=120)
    status = request.args.get("status", "").strip().lower()
    sort_dir = request.args.get("sort_dir", "asc").strip().lower()

    query = SocialMediaAccount.query
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            or_(
                SocialMediaAccount.platform.ilike(like_term),
                SocialMediaAccount.label.ilike(like_term),
                SocialMediaAccount.profile_url.ilike(like_term),
            )
        )
    if status == "active":
        query = query.filter(SocialMediaAccount.is_active.is_(True))
    elif status == "inactive":
        query = query.filter(SocialMediaAccount.is_active.is_(False))

    order_expr = (
        SocialMediaAccount.display_order.desc()
        if sort_dir == "desc"
        else SocialMediaAccount.display_order.asc()
    )
    items = query.order_by(order_expr, SocialMediaAccount.id.asc()).all()
    counts = {
        "total": db.session.query(func.count(SocialMediaAccount.id)).scalar() or 0,
        "active": db.session.query(func.count(SocialMediaAccount.id)).filter(SocialMediaAccount.is_active.is_(True)).scalar() or 0,
        "inactive": db.session.query(func.count(SocialMediaAccount.id)).filter(SocialMediaAccount.is_active.is_(False)).scalar() or 0,
    }
    return success_response(data=[i.to_dict() for i in items], meta={"counts": counts})


@admin_bp.post("/social-links")
@require_admin_auth
def create_admin_social_link():
    payload = request.get_json(silent=True) or {}
    platform = sanitize_text(payload.get("platform"), max_length=32).lower()
    if platform not in VALID_SOCIAL_PLATFORMS:
        return error_response("Invalid social media platform.", status_code=400)

    try:
        profile_url = validate_public_http_url(payload.get("profile_url"), "Profile URL")
    except ValidationError as exc:
        return error_response(str(exc), status_code=400)

    label = sanitize_text(payload.get("label"), max_length=80) or platform.capitalize()
    is_active = _parse_bool_flag(payload.get("is_active"), True)
    try:
        display_order = max(1, int(payload.get("display_order", 1)))
    except (TypeError, ValueError):
        return error_response("Display order must be a positive integer.", status_code=400)

    account = SocialMediaAccount(
        platform=platform,
        label=label,
        profile_url=profile_url,
        display_order=display_order,
        is_active=is_active,
    )
    db.session.add(account)
    db.session.commit()
    _log_activity("create", "social_media", account.id, f"Added {platform} social media link")
    return success_response(data=account.to_dict(), message="Social media link added.", status_code=201)


@admin_bp.route("/social-links/<int:link_id>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_social_link(link_id: int):
    account = db.session.get(SocialMediaAccount, link_id)
    if not account:
        return error_response("Social media link not found.", status_code=404)

    payload = request.get_json(silent=True) or {}
    if "platform" in payload:
        platform = sanitize_text(payload.get("platform"), max_length=32).lower()
        if platform not in VALID_SOCIAL_PLATFORMS:
            return error_response("Invalid social media platform.", status_code=400)
        account.platform = platform
    if "label" in payload:
        account.label = sanitize_text(payload.get("label"), max_length=80) or account.platform.capitalize()
    if "profile_url" in payload:
        try:
            account.profile_url = validate_public_http_url(payload.get("profile_url"), "Profile URL")
        except ValidationError as exc:
            return error_response(str(exc), status_code=400)
    if "display_order" in payload:
        try:
            account.display_order = max(1, int(payload.get("display_order")))
        except (TypeError, ValueError):
            return error_response("Display order must be a positive integer.", status_code=400)
    if "is_active" in payload:
        account.is_active = _parse_bool_flag(payload.get("is_active"), account.is_active)

    db.session.commit()
    _log_activity("update", "social_media", account.id, f"Updated {account.platform} social media link")
    return success_response(data=account.to_dict(), message="Social media link updated.")


@admin_bp.delete("/social-links/<int:link_id>")
@require_admin_auth
def delete_admin_social_link(link_id: int):
    account = db.session.get(SocialMediaAccount, link_id)
    if not account:
        return error_response("Social media link not found.", status_code=404)
    platform = account.platform
    db.session.delete(account)
    db.session.commit()
    _log_activity("delete", "social_media", link_id, f"Deleted {platform} social media link")
    return success_response(message="Social media link deleted.")


# ---------------------------------------------------------------------------
# Single-Admin Account / Profile Operations
# ---------------------------------------------------------------------------

def _get_or_create_admin_profile() -> AdminProfile:
    uid = g.admin_uid
    email = g.admin_email
    profile = AdminProfile.query.filter(
        or_(AdminProfile.firebase_uid == uid, AdminProfile.email == email)
    ).first()
    if not profile:
        display_name = sanitize_text((g.admin_token or {}).get("name"), max_length=120) or "Authorized Administrator"
        profile = AdminProfile(
            firebase_uid=uid,
            email=email,
            display_name=display_name,
        )
        db.session.add(profile)
        db.session.commit()
    return profile


@admin_bp.get("/account")
@require_admin_auth
def get_admin_account():
    profile = _get_or_create_admin_profile()
    return success_response(data=profile.to_dict())


@admin_bp.route("/account", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_account():
    profile = _get_or_create_admin_profile()
    payload = request.get_json(silent=True) or {}
    display_name = sanitize_text(payload.get("display_name"), max_length=120)
    if len(display_name) < 2:
        return error_response("Administrator name must be at least 2 characters.", status_code=400)
    profile.display_name = display_name
    db.session.commit()
    _log_activity("update", "admin_profile", profile.id, "Updated administrator display name")
    return success_response(data=profile.to_dict(), message="Profile updated successfully.")


@admin_bp.post("/account/avatar")
@require_admin_auth
def upload_admin_avatar():
    profile = _get_or_create_admin_profile()
    file_obj = request.files.get("avatar")
    if not file_obj or not file_obj.filename:
        return error_response("Please select an image file to upload.", status_code=400)

    raw_bytes = file_obj.read()
    try:
        validate_uploaded_image(raw_bytes, max_bytes=current_app.config["MAX_IMAGE_UPLOAD_BYTES"])
        uploaded = upload_image_bytes(raw_bytes, folder=current_app.config["CLOUDINARY_ADMIN_FOLDER"])
    except ValidationError as exc:
        return error_response(str(exc), status_code=400)
    except CloudinaryError as exc:
        return error_response(str(exc), status_code=503)

    old_public_id = profile.avatar_cloudinary_public_id
    profile.avatar_url = uploaded["url"]
    profile.avatar_cloudinary_public_id = uploaded["public_id"]
    db.session.commit()

    if old_public_id:
        delete_cloudinary_asset(old_public_id)

    _log_activity("update", "admin_profile", profile.id, "Updated administrator profile picture")
    return success_response(data=profile.to_dict(), message="Profile picture updated successfully.")


@admin_bp.delete("/account/avatar")
@require_admin_auth
def delete_admin_avatar():
    profile = _get_or_create_admin_profile()
    if profile.avatar_cloudinary_public_id:
        delete_cloudinary_asset(profile.avatar_cloudinary_public_id)
    profile.avatar_url = None
    profile.avatar_cloudinary_public_id = None
    db.session.commit()
    _log_activity("delete", "admin_profile", profile.id, "Removed administrator profile picture")
    return success_response(data=profile.to_dict(), message="Profile picture removed.")


# ---------------------------------------------------------------------------
# Legal Documents Management
# ---------------------------------------------------------------------------

VALID_LEGAL_SLUGS = {
    "privacy-policy",
    "refund-cancellation-policy",
    "terms-and-conditions",
    "cookie-policy",
    "disclaimer",
}


@admin_bp.get("/legal-documents")
@require_admin_auth
def list_admin_legal_documents():
    docs = LegalDocument.query.order_by(LegalDocument.id.asc()).all()
    return success_response(data=[d.to_dict() for d in docs])


@admin_bp.route("/legal-documents/<string:slug>", methods=["PUT", "PATCH"])
@require_admin_auth
def update_admin_legal_document(slug: str):
    clean_slug = slug.strip().lower()
    if clean_slug not in VALID_LEGAL_SLUGS:
        return error_response("Invalid legal document identifier.", status_code=400)

    doc = LegalDocument.query.filter_by(slug=clean_slug).first()
    if not doc:
        doc = LegalDocument(slug=clean_slug, title=clean_slug.replace("-", " ").title(), content="", is_active=True)
        db.session.add(doc)

    payload = request.get_json(silent=True) or {}
    if "title" in payload:
        title = sanitize_text(payload.get("title"), max_length=160)
        if len(title) < 2:
            return error_response("Document title must be at least 2 characters.", status_code=400)
        doc.title = title

    if "content" in payload:
        doc.content = sanitize_legal_content(payload.get("content"), max_length=50000)

    if "is_active" in payload:
        doc.is_active = _parse_bool_flag(payload.get("is_active"), doc.is_active)

    db.session.commit()
    _log_activity("update", "legal_document", doc.id, f"Updated legal document '{doc.title}'")
    return success_response(data=doc.to_dict(), message="Legal document saved successfully.")
