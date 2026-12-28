"""Cloudinary image upload and deletion helpers."""
from __future__ import annotations

import logging

import cloudinary
import cloudinary.uploader
from flask import current_app

logger = logging.getLogger(__name__)


class CloudinaryError(RuntimeError):
    """Raised when Cloudinary is unconfigured or an upload/delete fails."""


def _configure_cloudinary() -> None:
    cloud_name = current_app.config.get("CLOUDINARY_CLOUD_NAME", "")
    api_key = current_app.config.get("CLOUDINARY_API_KEY", "")
    api_secret = current_app.config.get("CLOUDINARY_API_SECRET", "")
    if not (cloud_name and api_key and api_secret):
        raise CloudinaryError("Image storage service (Cloudinary) is not configured.")
    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )


def upload_image_bytes(raw_bytes: bytes, folder: str) -> dict:
    """Upload validated image bytes to Cloudinary and return URL + public_id."""
    _configure_cloudinary()
    try:
        result = cloudinary.uploader.upload(
            raw_bytes,
            folder=folder,
            resource_type="image",
            unique_filename=True,
            overwrite=False,
        )
        return {
            "url": result["secure_url"],
            "public_id": result["public_id"],
        }
    except Exception as exc:
        logger.error("Cloudinary upload failed: %s", exc)
        raise CloudinaryError("Failed to upload image to media storage.") from exc


def delete_cloudinary_asset(public_id: str | None) -> bool:
    """Delete an asset from Cloudinary by public_id."""
    if not public_id:
        return False
    try:
        _configure_cloudinary()
        res = cloudinary.uploader.destroy(public_id, resource_type="image", invalidate=True)
        logger.info("Cloudinary destroy result for %s: %s", public_id, res.get("result"))
        return res.get("result") in {"ok", "not found"}
    except Exception as exc:
        logger.error("Cloudinary delete failed for %s: %s", public_id, exc)
        return False
