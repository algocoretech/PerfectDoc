"""Tests for Firebase-protected Admin API endpoints."""
from __future__ import annotations

import io

from app.extensions import db
from app.models import GalleryCategory, Inquiry
from tests.conftest import make_test_image_bytes


def test_admin_routes_require_valid_authorized_token(client, admin_headers):
    assert client.get("/api/v1/admin/dashboard").status_code == 401
    assert (
        client.get("/api/v1/admin/dashboard", headers={"Authorization": "Bearer other-user-token"}).status_code
        == 403
    )
    res = client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert res.status_code == 200
    assert "stats" in res.get_json()["data"]


def test_admin_category_and_service_crud(client, admin_headers):
    cat_res = client.post(
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "Test Legal Typing", "division": "document", "display_order": 9},
    )
    assert cat_res.status_code == 201
    cat_id = cat_res.get_json()["data"]["id"]

    svc_res = client.post(
        "/api/v1/admin/services",
        headers=admin_headers,
        json={
            "name": "Affidavit Typing",
            "category_id": cat_id,
            "short_description": "Affidavit typing support.",
            "is_active": True,
        },
    )
    assert svc_res.status_code == 201
    svc_id = svc_res.get_json()["data"]["id"]

    # Visible on public endpoint
    pub_res = client.get("/api/v1/public/services?division=document&per_page=100")
    assert any(s["id"] == svc_id for s in pub_res.get_json()["data"])

    # Deactivate hides from public endpoint
    upd = client.patch(
        f"/api/v1/admin/services/{svc_id}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert upd.status_code == 200
    pub_after = client.get("/api/v1/public/services?division=document&per_page=100")
    assert not any(s["id"] == svc_id for s in pub_after.get_json()["data"])

    # Delete
    assert client.delete(f"/api/v1/admin/categories/{cat_id}", headers=admin_headers).status_code == 200


def test_admin_gallery_upload_and_external_url(client, app, admin_headers, monkeypatch):
    with app.app_context():
        cat = GalleryCategory.query.first()
        cat_id = cat.id

    uploaded_calls = []
    deleted_ids = []

    def fake_upload(raw_bytes, folder):
        uploaded_calls.append(folder)
        return {"url": "https://res.cloudinary.com/demo/image/upload/v1/test.png", "public_id": "perfectdoc/gallery/test123"}

    def fake_delete(public_id):
        deleted_ids.append(public_id)
        return True

    monkeypatch.setattr("app.routes.admin.upload_image_bytes", fake_upload)
    monkeypatch.setattr("app.routes.admin.delete_cloudinary_asset", fake_delete)
    monkeypatch.setattr(
        "app.utils.validators.socket.getaddrinfo",
        lambda *args, **kwargs: [(2, 1, 6, "", ("93.184.216.34", 443))],
    )

    # 1. File upload goes to Cloudinary
    img_bytes = make_test_image_bytes("PNG")
    up_res = client.post(
        "/api/v1/admin/gallery/images",
        headers=admin_headers,
        data={
            "category_id": str(cat_id),
            "title": "Uploaded Photo",
            "image": (io.BytesIO(img_bytes), "office.png"),
        },
        content_type="multipart/form-data",
    )
    assert up_res.status_code == 201
    cloud_img_id = up_res.get_json()["data"]["id"]
    assert len(uploaded_calls) == 1

    # 2. External URL does NOT upload to Cloudinary
    url_res = client.post(
        "/api/v1/admin/gallery/images",
        headers=admin_headers,
        json={
            "category_id": cat_id,
            "title": "External Photo",
            "image_url": "https://images.example.com/office.jpg",
        },
    )
    assert url_res.status_code == 201
    ext_img_id = url_res.get_json()["data"]["id"]
    assert len(uploaded_calls) == 1  # unchanged!

    # 3. SSRF external URL blocked
    bad_res = client.post(
        "/api/v1/admin/gallery/images",
        headers=admin_headers,
        json={
            "category_id": cat_id,
            "title": "SSRF",
            "image_url": "http://127.0.0.1:8100/secret",
        },
    )
    assert bad_res.status_code == 400

    # 4. Delete external URL does NOT call Cloudinary destroy; delete Cloudinary image DOES
    assert client.delete(f"/api/v1/admin/gallery/images/{ext_img_id}", headers=admin_headers).status_code == 200
    assert deleted_ids == []
    assert client.delete(f"/api/v1/admin/gallery/images/{cloud_img_id}", headers=admin_headers).status_code == 200
    assert deleted_ids == ["perfectdoc/gallery/test123"]


def test_admin_inquiry_status_social_and_account(client, app, admin_headers, monkeypatch):
    with app.app_context():
        inq = Inquiry(
            reference_id="PD-20261228-ABCD",
            full_name="Test Applicant",
            mobile_number="9988776655",
            division="document",
            category_name="CSC Services",
            subject="Test Subject",
            message="Testing admin inquiry management workflow.",
            status="new",
        )
        db.session.add(inq)
        db.session.commit()
        inq_id = inq.id

    list_res = client.get("/api/v1/admin/inquiries?search=Test+Applicant", headers=admin_headers)
    assert list_res.status_code == 200
    assert len(list_res.get_json()["data"]) == 1

    patch_res = client.patch(
        f"/api/v1/admin/inquiries/{inq_id}/status",
        headers=admin_headers,
        json={"status": "resolved"},
    )
    assert patch_res.status_code == 200
    assert patch_res.get_json()["data"]["status"] == "resolved"

    # Social link CRUD
    soc_res = client.post(
        "/api/v1/admin/social-links",
        headers=admin_headers,
        json={"platform": "facebook", "profile_url": "https://facebook.com/perfectdoc", "display_order": 1},
    )
    assert soc_res.status_code == 201
    soc_id = soc_res.get_json()["data"]["id"]
    assert len(client.get("/api/v1/public/social-links").get_json()["data"]) == 1
    assert client.delete(f"/api/v1/admin/social-links/{soc_id}", headers=admin_headers).status_code == 200

    # Account avatar upload separates folder from gallery
    folders = []
    monkeypatch.setattr(
        "app.routes.admin.upload_image_bytes",
        lambda raw, folder: folders.append(folder) or {"url": "https://res.cloudinary.com/demo/avatar.png", "public_id": "perfectdoc/admin/av1"},
    )
    monkeypatch.setattr("app.routes.admin.delete_cloudinary_asset", lambda pid: True)

    av_res = client.post(
        "/api/v1/admin/account/avatar",
        headers=admin_headers,
        data={"avatar": (io.BytesIO(make_test_image_bytes("WEBP")), "avatar.webp")},
        content_type="multipart/form-data",
    )
    assert av_res.status_code == 200
    assert folders == ["perfectdoc/admin"]
    assert client.delete("/api/v1/admin/account/avatar", headers=admin_headers).status_code == 200


def test_admin_legal_documents_management(client, admin_headers):
    res = client.get("/api/v1/admin/legal-documents", headers=admin_headers)
    assert res.status_code == 200
    assert len(res.get_json()["data"]) == 5

    upd = client.put(
        "/api/v1/admin/legal-documents/disclaimer",
        headers=admin_headers,
        json={
            "title": "Updated Disclaimer",
            "content": "<h2>Notice</h2><p>Updated policy</p><script>alert(1)</script>",
            "is_active": True,
        },
    )
    assert upd.status_code == 200
    saved = upd.get_json()["data"]
    assert saved["title"] == "Updated Disclaimer"
    assert "<script>" not in saved["content"]
    assert "<h2>Notice</h2>" in saved["content"]
