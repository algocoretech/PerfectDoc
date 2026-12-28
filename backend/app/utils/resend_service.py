"""Resend API email notification service for public inquiries."""
from __future__ import annotations

import html
import logging

import resend
from flask import current_app

logger = logging.getLogger(__name__)


def _build_inquiry_email_html(inquiry) -> str:
    division_label = "Document Services" if inquiry.division == "document" else "Travel Services"
    submitted_at = inquiry.created_at.strftime("%d %b %Y, %I:%M %p UTC") if inquiry.created_at else "Just now"

    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>New Perfectdoc Inquiry</title></head>
<body style="margin:0;padding:24px;background:#f7f8fc;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e1e1f3;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#0028AE;padding:20px 28px;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;line-height:28px;">New Customer Inquiry — Perfectdoc</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#E8EDFF;">Reference ID: <strong>{html.escape(inquiry.reference_id)}</strong></p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="width:170px;color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Customer Name</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(inquiry.full_name)}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Mobile Number</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(inquiry.mobile_number)}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Email Address</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(inquiry.email or 'Not provided')}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Business Division</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(division_label)}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Service Category</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(inquiry.category_name or 'General')}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Selected Service</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(inquiry.service_name or 'Not specified')}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Subject</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(inquiry.subject or 'Service Inquiry')}</td>
          </tr>
          <tr>
            <td style="color:#626262;border-bottom:1px solid #f0f2f8;"><strong>Submitted On</strong></td>
            <td style="border-bottom:1px solid #f0f2f8;">{html.escape(submitted_at)}</td>
          </tr>
        </table>
        <div style="margin-top:20px;padding:16px;background:#f7f8fc;border-left:4px solid #FD5901;border-radius:6px;">
          <div style="font-size:12px;text-transform:uppercase;color:#626262;margin-bottom:6px;"><strong>Customer Message</strong></div>
          <div style="font-size:14px;line-height:22px;white-space:pre-wrap;">{html.escape(inquiry.message)}</div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background:#f7f8fc;padding:14px 28px;font-size:12px;color:#626262;">
        Perfect Document &amp; Travel Center · Dhakol (Zirakpur), Tehsil SAS Nagar, Mohali (140603)
      </td>
    </tr>
  </table>
</body>
</html>"""


def send_inquiry_alert_email(inquiry) -> tuple[str, str | None, str | None]:
    """
    Send inquiry notification email via Resend.
    Returns: (status ['sent'|'failed'|'skipped'], provider_message_id, error_message)
    """
    api_key = current_app.config.get("RESEND_API_KEY", "")
    sender = current_app.config.get("RESEND_SENDER_EMAIL", "no-reply@perfectdoc.in")
    recipient = current_app.config.get("INQUIRY_ALERT_RECIPIENT", "support@perfectdoc.in")

    if not api_key:
        logger.warning("RESEND_API_KEY is not configured; inquiry %s email alert skipped.", inquiry.reference_id)
        return "skipped", None, "Resend API key is not configured."

    try:
        resend.api_key = api_key
        params = {
            "from": f"Perfectdoc Inquiries <{sender}>",
            "to": [recipient],
            "subject": f"[{inquiry.reference_id}] New {inquiry.division.title()} Inquiry: {inquiry.category_name or 'General'}",
            "html": _build_inquiry_email_html(inquiry),
        }
        if inquiry.email:
            params["reply_to"] = inquiry.email

        response = resend.Emails.send(params)
        message_id = response.get("id") if isinstance(response, dict) else getattr(response, "id", None)
        logger.info("Sent inquiry alert email for %s (id=%s)", inquiry.reference_id, message_id)
        return "sent", message_id, None
    except Exception as exc:
        logger.error("Resend email delivery failed for %s: %s", inquiry.reference_id, exc)
        return "failed", None, str(exc)[:490]
