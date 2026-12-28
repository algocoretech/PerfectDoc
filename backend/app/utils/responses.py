"""Consistent JSON API response helpers."""
from __future__ import annotations

from flask import jsonify


def success_response(data=None, message: str = "Success", status_code: int = 200, meta: dict | None = None):
    payload = {
        "success": True,
        "message": message,
        "data": data,
    }
    if meta is not None:
        payload["meta"] = meta
    return jsonify(payload), status_code


def error_response(message: str = "Request failed", status_code: int = 400, errors: dict | None = None):
    payload = {
        "success": False,
        "message": message,
    }
    if errors:
        payload["errors"] = errors
    return jsonify(payload), status_code
