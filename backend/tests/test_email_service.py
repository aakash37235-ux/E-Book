"""Tests for email_service (Resend API, SMTP STARTTLS/SSL, unconfigured skip, zero OTP logging)."""
from __future__ import annotations

import logging
import sys
from pathlib import Path
from unittest.mock import MagicMock

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings
from app.email_service import is_email_configured, send_password_reset_otp


def _cfg(**overrides) -> Settings:
    base = dict(
        database_url="sqlite:///:memory:",
        cors_origins=[],
        cookie_secure=False,
        owner_setup_key="",
        upload_dir=Path("/tmp"),
        smtp_host="",
        smtp_port=587,
        smtp_user="",
        smtp_password="",
        smtp_from="",
        resend_api_key="",
        razorpay_key_id="",
    )
    base.update(overrides)
    return Settings(**base)


def test_unconfigured_email_skips_safely_without_logging_otp(caplog):
    cfg = _cfg()
    assert is_email_configured(cfg) is False
    with caplog.at_level(logging.INFO):
        ok = send_password_reset_otp(to_email="user@example.com", otp="482910", settings=cfg)
    assert ok is False
    assert "482910" not in caplog.text


def test_resend_delivery_sends_otp_without_logging_it(monkeypatch, caplog):
    cfg = _cfg(resend_api_key="re_test_placeholder", smtp_from="Medhira <onboarding@resend.dev>")
    assert is_email_configured(cfg) is True
    captured = {}

    def fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        resp = MagicMock()
        resp.status_code = 200
        return resp

    monkeypatch.setattr("app.email_service.httpx.post", fake_post)
    with caplog.at_level(logging.INFO):
        ok = send_password_reset_otp(to_email="reader@example.com", otp="739104", settings=cfg)
    assert ok is True
    assert captured["url"] == "https://api.resend.com/emails"
    assert "739104" in captured["json"]["text"]
    assert "739104" not in caplog.text
    assert "re_test_placeholder" not in caplog.text


def test_smtp_starttls_and_ssl_delivery(monkeypatch, caplog):
    calls = []

    class FakeSMTP:
        def __init__(self, host, port, timeout=None):
            calls.append(("init", host, port))
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def starttls(self): calls.append(("starttls",))
        def login(self, u, p): calls.append(("login", u))
        def send_message(self, msg): calls.append(("send", msg["To"]))

    monkeypatch.setattr("app.email_service.smtplib.SMTP", FakeSMTP)
    monkeypatch.setattr("app.email_service.smtplib.SMTP_SSL", FakeSMTP)

    cfg_tls = _cfg(smtp_host="smtp.gmail.com", smtp_port=587, smtp_user="u@gmail.com", smtp_password="pw", smtp_from="u@gmail.com")
    assert is_email_configured(cfg_tls) is True
    with caplog.at_level(logging.INFO):
        assert send_password_reset_otp(to_email="r@example.com", otp="654321", settings=cfg_tls) is True
    assert ("starttls",) in calls
    assert ("send", "r@example.com") in calls
    assert "654321" not in caplog.text

    calls.clear()
    cfg_ssl = _cfg(smtp_host="smtp.gmail.com", smtp_port=465, smtp_user="u@gmail.com", smtp_password="pw", smtp_from="u@gmail.com")
    assert send_password_reset_otp(to_email="r@example.com", otp="123456", settings=cfg_ssl) is True
    assert ("init", "smtp.gmail.com", 465) in calls
    assert ("send", "r@example.com") in calls
