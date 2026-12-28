"""Tests for input validation, SSRF protection, and image binary validation."""
from __future__ import annotations

import pytest

from app.utils.validators import (
    ValidationError,
    sanitize_text,
    validate_external_image_url,
    validate_uploaded_image,
)
from tests.conftest import make_test_image_bytes


@pytest.mark.parametrize(
    "bad_url",
    [
        "file:///etc/passwd",
        "ftp://example.com/image.png",
        "http://localhost/image.png",
        "http://127.0.0.1/image.png",
        "http://169.254.169.254/latest/meta-data",
        "http://10.0.0.1/internal.png",
        "http://172.16.0.5/internal.png",
        "http://192.168.1.10/internal.png",
        "http://[::1]/image.png",
        "http://mysql:3306/image.png",
        "http://backend.internal/image.png",
        "https://user:pass@example.com/image.png",
        "https://example.com:8080/image.png",
    ],
)
def test_ssrf_blocks_unsafe_urls(bad_url):
    with pytest.raises(ValidationError):
        validate_external_image_url(bad_url, resolve_dns=False)


def test_ssrf_allows_public_https_url(monkeypatch):
    monkeypatch.setattr(
        "app.utils.validators.socket.getaddrinfo",
        lambda *args, **kwargs: [(2, 1, 6, "", ("93.184.216.34", 443))],
    )
    cleaned = validate_external_image_url("https://cdn.example.com/gallery/photo.webp", resolve_dns=True)
    assert cleaned == "https://cdn.example.com/gallery/photo.webp"


def test_ssrf_blocks_dns_resolving_to_private_ip(monkeypatch):
    monkeypatch.setattr(
        "app.utils.validators.socket.getaddrinfo",
        lambda *args, **kwargs: [(2, 1, 6, "", ("10.10.0.12", 443))],
    )
    with pytest.raises(ValidationError):
        validate_external_image_url("https://rebind.example.com/photo.jpg", resolve_dns=True)


def test_image_validation_accepts_jpeg_png_webp():
    for fmt, expected_mime in [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp")]:
        raw = make_test_image_bytes(fmt)
        detected_fmt, mime, size = validate_uploaded_image(raw)
        assert detected_fmt == fmt
        assert mime == expected_mime
        assert size == len(raw)


def test_image_validation_rejects_oversized_and_fake_files():
    with pytest.raises(ValidationError):
        validate_uploaded_image(b"not-a-real-image-file")

    # Exceeds 1 MB limit
    oversized = b"x" * (1024 * 1024 + 1)
    with pytest.raises(ValidationError):
        validate_uploaded_image(oversized, max_bytes=1024 * 1024)


def test_sanitize_strips_html():
    assert sanitize_text("<script>alert(1)</script>Hello <b>World</b>") == "alert(1)Hello World"
