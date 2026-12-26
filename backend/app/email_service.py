"""Email-only OTP delivery service supporting free Resend API and SMTP (STARTTLS/SSL).

Never returns or logs raw OTPs, passwords, API keys, or email bodies.
"""
from __future__ import annotations

import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage

import httpx

from app.config import Settings

logger = logging.getLogger("medhira.email")


@dataclass(frozen=True)
class SentEmail:
    to_email: str
    otp: str


_test_outbox: list[SentEmail] = []


def reset_test_outbox() -> None:
    _test_outbox.clear()


def get_test_outbox() -> list[SentEmail]:
    return list(_test_outbox)


def is_email_configured(settings: Settings) -> bool:
    has_resend = bool(settings.resend_api_key and settings.smtp_from)
    has_smtp = bool(settings.smtp_host and settings.smtp_from)
    return has_resend or has_smtp


def send_password_reset_otp(
    *,
    to_email: str,
    otp: str,
    settings: Settings,
    enable_test_outbox: bool = False,
) -> bool:
    """Send 6-digit password reset OTP by email only. Never returns or logs the OTP."""
    if enable_test_outbox:
        _test_outbox.append(SentEmail(to_email=to_email, otp=otp))
        return True

    subject = "Medhira E-Book Store — Password Reset OTP"
    body_text = (
        "Use this 6-digit code to reset your Medhira password (expires in 10 minutes):\n\n"
        f"{otp}\n\n"
        "If you did not request this, you can safely ignore this email."
    )

    # Option A: Resend HTTPS API (works even when free hosts block outbound SMTP port 587)
    if settings.resend_api_key and settings.smtp_from:
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.resend_api_key}"},
                json={
                    "from": settings.smtp_from,
                    "to": [to_email],
                    "subject": subject,
                    "text": body_text,
                },
                timeout=10.0,
            )
            if 200 <= resp.status_code < 300:
                logger.info("password_reset_email_sent_resend")
                return True
            logger.warning("password_reset_email_failed_resend status=%s", resp.status_code)
            return False
        except Exception:
            logger.warning("password_reset_email_error_resend")
            return False

    # Option B: Standard SMTP (Gmail App Password, Brevo, Zoho, etc.)
    if not settings.smtp_host or not settings.smtp_from:
        logger.info("password_reset_email_skipped_not_configured")
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.set_content(body_text)

    try:
        if settings.smtp_port == 465:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=10) as server:
                if settings.smtp_user and settings.smtp_password:
                    server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
                server.starttls()
                if settings.smtp_user and settings.smtp_password:
                    server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
        logger.info("password_reset_email_sent_smtp")
        return True
    except Exception:
        logger.warning("password_reset_email_failed_smtp")
        return False
