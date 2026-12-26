"""TDD tests verifying Issue #52: OWNER_SETUP_KEY is strictly required in production."""
from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings
from app.database import Base, create_app_engine, make_session_factory
from app.main import create_app
from app.seed import seed_sample_books


def _make_app(tmp_path: Path, *, app_env: str, setup_key: str):
    db_file = tmp_path / f"db_{app_env}_{len(setup_key)}.db"
    up_dir = tmp_path / f"up_{app_env}_{len(setup_key)}"
    up_dir.mkdir(parents=True, exist_ok=True)
    engine = create_app_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)
    SL = make_session_factory(engine)
    with SL() as db:
        seed_sample_books(db)
    cfg = Settings(
        database_url=f"sqlite:///{db_file}",
        cors_origins=[],
        cookie_secure=False,
        owner_setup_key=setup_key,
        upload_dir=up_dir,
        smtp_host="",
        smtp_port=587,
        smtp_user="",
        smtp_password="",
        smtp_from="",
        resend_api_key="",
        razorpay_key_id="",
        app_env=app_env,
    )
    return create_app(engine=engine, session_factory=SL, settings=cfg), engine


def test_production_refuses_missing_or_short_owner_setup_key(tmp_path: Path):
    app_missing, eng1 = _make_app(tmp_path, app_env="production", setup_key="")
    try:
        c = TestClient(app_missing)
        st = c.get("/api/owner/setup-status").json()
        assert st["configured"] is False
        assert st["setup_allowed"] is False
        assert st["requires_setup_key"] is True
        r = c.post("/api/owner/setup", json={"email": "owner@example.com", "password": "strong-password-123"})
        assert r.status_code == 503
    finally:
        eng1.dispose()

    app_short, eng2 = _make_app(tmp_path, app_env="production", setup_key="too-short")
    try:
        c = TestClient(app_short)
        assert c.get("/api/owner/setup-status").json()["setup_allowed"] is False
        r = c.post(
            "/api/owner/setup",
            json={"email": "owner@example.com", "password": "strong-password-123", "setup_key": "too-short"},
        )
        assert r.status_code == 503
    finally:
        eng2.dispose()


def test_production_requires_exact_strong_key_and_locks_after_setup(tmp_path: Path):
    strong_key = "a-very-long-test-setup-key-12345"
    app_ok, eng = _make_app(tmp_path, app_env="production", setup_key=strong_key)
    try:
        c = TestClient(app_ok)
        st = c.get("/api/owner/setup-status").json()
        assert st["setup_allowed"] is True
        assert st["requires_setup_key"] is True
        assert strong_key not in str(st)

        # Wrong key rejected
        bad = c.post(
            "/api/owner/setup",
            json={"email": "owner@example.com", "password": "strong-password-123", "setup_key": "wrong-key-999999"},
        )
        assert bad.status_code == 403

        # Right key succeeds once
        good = c.post(
            "/api/owner/setup",
            json={"email": "owner@example.com", "password": "strong-password-123", "setup_key": strong_key},
        )
        assert good.status_code == 201
        assert good.json()["user"]["seller_id"] == "AKASH-001"

        # Permanently locked afterward
        again = c.post(
            "/api/owner/setup",
            json={"email": "other@example.com", "password": "strong-password-123", "setup_key": strong_key},
        )
        assert again.status_code == 409
    finally:
        eng.dispose()
