"""Environment-driven settings for Medhira backend (zero hardcoded secrets)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

OWNER_SELLER_ID = "AKASH-001"
SESSION_COOKIE_NAME = "medhira_session"
SESSION_TTL_DAYS = 14
OTP_TTL_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
COMMISSION_RATE = 0.20  # Medhira keeps 20%, seller keeps 80%
RAZORPAY_FEE_RATE = 0.02  # Razorpay ~2% fee comes off FIRST before the 80/20 split (Issue #64)
MIN_OWNER_SETUP_KEY_LEN = 16


def _safe_int_env(name: str, default: int) -> int:
    """Read an int env var, falling back to the default on empty/invalid values."""
    raw = os.getenv(name, "")
    if raw is None or str(raw).strip() == "":
        return default
    try:
        return int(str(raw).strip())
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    database_url: str
    cors_origins: list[str]
    cookie_secure: bool
    owner_setup_key: str
    upload_dir: Path
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password: str
    smtp_from: str
    resend_api_key: str
    razorpay_key_id: str
    razorpay_key_secret: str = ""
    app_env: str = "development"


def load_settings() -> Settings:
    raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    database_url = os.getenv("DATABASE_URL", "").strip()
    if app_env == "production" and not database_url:
        # Fail fast instead of silently falling back to a local SQLite file
        # that would vanish on the next redeploy.
        raise RuntimeError("DATABASE_URL must be set when APP_ENV=production.")
    return Settings(
        database_url=database_url or "sqlite:///./medhira.db",
        cors_origins=origins,
        cookie_secure=os.getenv("COOKIE_SECURE", "false").strip().lower() == "true",
        owner_setup_key=os.getenv("OWNER_SETUP_KEY", "").strip(),
        upload_dir=Path(os.getenv("UPLOAD_DIR", "./uploads")).resolve(),
        smtp_host=os.getenv("SMTP_HOST", "").strip(),
        smtp_port=_safe_int_env("SMTP_PORT", 587),
        smtp_user=os.getenv("SMTP_USER", "").strip(),
        smtp_password=os.getenv("SMTP_PASSWORD", "").strip(),
        smtp_from=os.getenv("SMTP_FROM", "").strip(),
        resend_api_key=os.getenv("RESEND_API_KEY", "").strip(),
        razorpay_key_id=os.getenv("RAZORPAY_KEY_ID", "").strip(),
        razorpay_key_secret=os.getenv("RAZORPAY_KEY_SECRET", "").strip(),
        app_env=app_env,
    )
