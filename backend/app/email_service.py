"""Email-only OTP delivery interface (no SMS, never logs raw OTPs or secrets)."""
from __future__ import annotations

import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage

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


def send_password_reset_otp(
    *,
    to_email: str,
    otp: str,
    settings: Settings,
    enable_test_outbox: bool = False,
) -> None:
    """Send 6-digit password reset OTP by email only. Never returns or logs the OTP."""
    if enable_test_outbox:
        _test_outbox.append(SentEmail(to_email=to_email, otp=otp))
        return

    if not settings.smtp_host or not settings.smtp_from:
        # Safe bounded log event without leaking the OTP or email body
        logger.info("password_reset_email_skipped_no_smtp")
        return

    msg = EmailMessage()
    msg["Subject"] = "Medhira E-Book Store — Password Reset OTP"
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.set_content(
        "Use this 6-digit code to reset your Medhira password (expires in 10 minutes):\n\n"
        f"{otp}\n\n"
        "If you did not request this, you can safely ignore this email."
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls()
            if settings.smtp_user and settings.smtp_password:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        logger.info("password_reset_email_sent")
    except Exception:
        logger.warning("password_reset_email_failed")
