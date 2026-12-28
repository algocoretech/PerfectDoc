"""Google reCAPTCHA v3 server-side verification service."""
from __future__ import annotations

import logging

import requests
from flask import current_app

logger = logging.getLogger(__name__)

VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify"


def verify_recaptcha_token(token: str | None, remote_ip: str | None = None) -> tuple[bool, float | None, str]:
    """Verify Google reCAPTCHA v3 token, expected action, and minimum score."""
    secret_key = current_app.config.get("RECAPTCHA_SECRET_KEY", "")
    expected_action = current_app.config.get("RECAPTCHA_EXPECTED_ACTION", "inquiry_submit")
    min_score = float(current_app.config.get("RECAPTCHA_MIN_SCORE", 0.5))

    if not secret_key:
        logger.warning("RECAPTCHA_SECRET_KEY is not configured.")
        return False, None, "Inquiry verification is temporarily unavailable."

    if not token or not isinstance(token, str) or len(token.strip()) < 10:
        return False, None, "Security verification token is missing or invalid."

    payload = {
        "secret": secret_key,
        "response": token.strip(),
    }
    if remote_ip:
        payload["remoteip"] = remote_ip

    try:
        resp = requests.post(VERIFY_URL, data=payload, timeout=8)
        resp.raise_for_status()
        result = resp.json()
    except requests.RequestException as exc:
        logger.error("reCAPTCHA verification request failed: %s", exc)
        return False, None, "Unable to complete security verification. Please try again."

    if not result.get("success"):
        logger.warning("reCAPTCHA rejected token: %s", result.get("error-codes"))
        return False, None, "Security verification failed. Please refresh and try again."

    action = result.get("action")
    if expected_action and action != expected_action:
        logger.warning("reCAPTCHA action mismatch: got=%s expected=%s", action, expected_action)
        return False, None, "Security verification action mismatch."

    try:
        score = float(result.get("score", 0.0))
    except (TypeError, ValueError):
        score = 0.0

    if score < min_score:
        logger.warning("reCAPTCHA score too low: score=%.2f min=%.2f", score, min_score)
        return False, score, "Your submission could not be verified. Please contact us by phone."

    return True, score, ""
