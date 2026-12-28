"""Input validation, sanitization, SSRF-safe URL validation, and image file checks."""
from __future__ import annotations

import io
import ipaddress
import re
import socket
from html.parser import HTMLParser
from urllib.parse import urlparse

from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_FORMATS = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
PHONE_CLEAN_REGEX = re.compile(r"[\s\-\(\)+]+")
HTML_TAG_REGEX = re.compile(r"<[^>]*>")
CONTROL_CHAR_REGEX = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
    "metadata.google.internal",
    "metadata",
    "mysql",
    "backend",
    "public_website",
    "admin_panel",
    "redis",
}

BLOCKED_HOST_SUFFIXES = (
    ".local",
    ".internal",
    ".localhost",
    ".localdomain",
    ".home.arpa",
)

CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")


class ValidationError(Exception):
    """Raised when user or admin input fails validation."""


def sanitize_text(value: str | None, max_length: int = 500, allow_newlines: bool = False) -> str:
    if value is None:
        return ""
    if not isinstance(value, str):
        value = str(value)
    cleaned = HTML_TAG_REGEX.sub("", value)
    cleaned = CONTROL_CHAR_REGEX.sub("", cleaned)
    if not allow_newlines:
        cleaned = re.sub(r"[\r\n]+", " ", cleaned)
    cleaned = cleaned.strip()
    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].strip()
    return cleaned


def slugify(value: str) -> str:
    text = sanitize_text(value, max_length=160).lower()
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-") or "item"


def validate_email(email: str | None, required: bool = False) -> str:
    cleaned = sanitize_text(email, max_length=160).lower()
    if not cleaned:
        if required:
            raise ValidationError("Email address is required.")
        return ""
    if not EMAIL_REGEX.match(cleaned):
        raise ValidationError("Please enter a valid email address.")
    return cleaned


def validate_phone(phone: str | None) -> str:
    cleaned = sanitize_text(phone, max_length=25)
    if not cleaned:
        raise ValidationError("Mobile number is required.")
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 10 or len(digits) > 15:
        raise ValidationError("Please enter a valid 10 to 15 digit mobile number.")
    return cleaned


def validate_public_http_url(url: str | None, field_name: str = "URL") -> str:
    cleaned = sanitize_text(url, max_length=512)
    if not cleaned:
        raise ValidationError(f"{field_name} is required.")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"}:
        raise ValidationError(f"{field_name} must start with http:// or https://.")
    if not parsed.netloc or not parsed.hostname:
        raise ValidationError(f"{field_name} must contain a valid domain name.")
    if parsed.username or parsed.password:
        raise ValidationError(f"{field_name} must not include embedded credentials.")
    return cleaned


def _is_forbidden_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    ):
        return True
    if isinstance(ip_obj, ipaddress.IPv4Address) and ip_obj in CGNAT_NETWORK:
        return True
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
        return _is_forbidden_ip(ip_obj.ipv4_mapped)
    return False


def validate_external_image_url(url: str | None, resolve_dns: bool = True) -> str:
    """Validate an externally hosted image URL with strict SSRF protections."""
    cleaned = sanitize_text(url, max_length=1024)
    if not cleaned:
        raise ValidationError("Image URL is required.")

    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"}:
        raise ValidationError("Only HTTP and HTTPS image URLs are allowed.")
    if parsed.username or parsed.password:
        raise ValidationError("Image URL must not include credentials.")

    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        raise ValidationError("Image URL must include a valid host.")
    if hostname in BLOCKED_HOSTNAMES or any(hostname.endswith(suffix) for suffix in BLOCKED_HOST_SUFFIXES):
        raise ValidationError("Internal, local, or private network image URLs are not permitted.")

    if parsed.port and parsed.port not in {80, 443}:
        raise ValidationError("Only standard HTTP/HTTPS ports (80, 443) are permitted for image URLs.")

    # Check if host is an IP literal
    ip_obj = None
    try:
        ip_obj = ipaddress.ip_address(hostname)
    except ValueError:
        ip_obj = None

    if ip_obj is not None:
        if _is_forbidden_ip(ip_obj):
            raise ValidationError("Private, loopback, or reserved IP addresses are not permitted.")
        return cleaned

    # Require at least one dot for public hostnames
    if "." not in hostname:
        raise ValidationError("Image URL must use a valid public domain name.")

    if resolve_dns:
        try:
            addr_info = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
        except socket.gaierror as exc:
            raise ValidationError("Could not verify the external image host.") from exc

        for entry in addr_info:
            ip_str = entry[4][0].split("%")[0]
            try:
                resolved_ip = ipaddress.ip_address(ip_str)
            except ValueError as exc:
                raise ValidationError("Invalid resolved host address.") from exc
            if _is_forbidden_ip(resolved_ip):
                raise ValidationError("Image URL resolves to a restricted network address.")

    return cleaned


def validate_uploaded_image(raw_bytes: bytes, max_bytes: int = 1024 * 1024) -> tuple[str, str, int]:
    """Validate uploaded image size and true binary MIME type via Pillow."""
    if not raw_bytes:
        raise ValidationError("No image file was uploaded.")

    size_bytes = len(raw_bytes)
    if size_bytes > max_bytes:
        max_mb = max_bytes / (1024 * 1024)
        raise ValidationError(f"Image size must not exceed {max_mb:.0f} MB.")

    # Guard against decompression bombs
    Image.MAX_IMAGE_PIXELS = 40_000_000

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            width, height = img.size
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError("Invalid or corrupted image file. Only JPEG, PNG, and WebP are allowed.") from exc

    if img_format not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError("Unsupported image format. Only JPEG, PNG, and WebP images are allowed.")

    if width <= 0 or height <= 0 or width > 8000 or height > 8000:
        raise ValidationError("Image dimensions are invalid or exceed allowed limits.")

    return img_format, ALLOWED_IMAGE_FORMATS[img_format], size_bytes


ALLOWED_LEGAL_TAGS = {
    "h2", "h3", "h4", "p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "u", "blockquote", "a"
}
SELF_CLOSING_LEGAL_TAGS = {"br"}


class _SafeLegalHTMLSanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self._parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        tag_l = tag.lower()
        if tag_l in {"script", "style", "iframe", "object", "embed"}:
            self._skip_depth += 1
            return
        if self._skip_depth > 0 or tag_l not in ALLOWED_LEGAL_TAGS:
            return
        if tag_l == "a":
            href = ""
            for k, v in attrs:
                if k.lower() == "href" and v:
                    val = v.strip()
                    if val.startswith(("https://", "http://", "mailto:", "tel:", "/")):
                        href = val.replace('"', "&quot;")
                    break
            if href:
                self._parts.append(f'<a href="{href}" rel="noopener noreferrer">')
            else:
                self._parts.append("<a>")
        elif tag_l in SELF_CLOSING_LEGAL_TAGS:
            self._parts.append(f"<{tag_l}>")
        else:
            self._parts.append(f"<{tag_l}>")

    def handle_endtag(self, tag):
        tag_l = tag.lower()
        if tag_l in {"script", "style", "iframe", "object", "embed"}:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth > 0 or tag_l not in ALLOWED_LEGAL_TAGS or tag_l in SELF_CLOSING_LEGAL_TAGS:
            return
        self._parts.append(f"</{tag_l}>")

    def handle_data(self, data):
        if self._skip_depth > 0:
            return
        escaped = data.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        self._parts.append(escaped)

    def handle_entityref(self, name):
        if self._skip_depth == 0:
            self._parts.append(f"&{name};")

    def handle_charref(self, name):
        if self._skip_depth == 0:
            self._parts.append(f"&#{name};")

    def get_html(self) -> str:
        return "".join(self._parts).strip()


def sanitize_legal_content(value: str | None, max_length: int = 50000) -> str:
    """Sanitize legal document content while preserving safe formatting tags or plain text."""
    if value is None:
        return ""
    raw = CONTROL_CHAR_REGEX.sub("", str(value)).strip()
    if len(raw) > max_length:
        raw = raw[:max_length].strip()
    sanitizer = _SafeLegalHTMLSanitizer()
    sanitizer.feed(raw)
    sanitizer.close()
    return sanitizer.get_html()
