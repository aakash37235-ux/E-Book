"""Comprehensive TDD suite for Medhira FastAPI backend (Issue #42 Phase 1)."""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_medhira.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("COOKIE_SECURE", "false")
    monkeypatch.setenv("OWNER_SETUP_KEY", "")

    from app.database import Base, create_app_engine, make_session_factory
    from app.email_service import SentEmail, reset_test_outbox, get_test_outbox
    from app.main import create_app
    from app.seed import seed_sample_books

    engine = create_app_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)
    SessionLocal = make_session_factory(engine)
    with SessionLocal() as db:
        seed_sample_books(db)

    reset_test_outbox()
    app = create_app(engine=engine, session_factory=SessionLocal, enable_test_outbox=True)
    with TestClient(app) as client:
        yield {
            "client": client,
            "app": app,
            "SessionLocal": SessionLocal,
            "get_outbox": get_test_outbox,
            "upload_dir": upload_dir,
        }
    engine.dispose()


def _new_client(app) -> TestClient:
    return TestClient(app)


def test_health_and_seeded_books_issue_40(test_env):
    c = test_env["client"]
    h = c.get("/api/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    res = c.get("/api/books")
    assert res.status_code == 200
    books = res.json()["books"]
    assert len(books) == 15

    by_id = {b["id"]: b for b in books}
    assert by_id["b01"]["seller"]["name"] == "Akash Prabhu"
    assert by_id["b01"]["seller"]["seller_id"] == "AKASH-001"
    assert by_id["b01"]["seller"]["shop_name"] is None
    assert by_id["b01"]["seller"]["address"] is None
    assert by_id["b01"]["seller"]["is_new"] is True
    # Issue #40 + #80: b02-b15 keep their invented buyer-facing seller name/shop/address
    # while Seller ID is now shown on EVERY book, and email/mobile are never exposed.
    assert by_id["b02"]["seller"]["name"] == "Deccan Desk Press"
    assert by_id["b02"]["seller"]["seller_id"] == "AKASH-001"
    assert by_id["b02"]["seller"]["shop_name"] == "Deccan Desk Bookshop"
    assert by_id["b02"]["seller"]["address"]
    assert by_id["b02"]["seller"]["is_new"] is False
    for b in books:
        assert "email" not in b["seller"]
        assert "mobile" not in b["seller"]
        assert b["seller"]["seller_id"] == "AKASH-001"
        if b["id"] != "b01":
            assert b["seller"]["shop_name"]
            assert b["seller"]["address"]
    # Search and shelf filtering work
    assert len(c.get("/api/books?shelf=trending").json()["books"]) >= 3
    assert len(c.get("/api/books?category=Fiction").json()["books"]) >= 1
    assert any(b["id"] == "b01" for b in c.get("/api/books?q=Mylapore").json()["books"])


def test_owner_setup_argon2_hash_and_seller_count(test_env):
    from app.models import User

    c = test_env["client"]
    # Before setup, owner endpoints return 401
    assert c.get("/api/owner/analytics").status_code == 401

    setup = c.post(
        "/api/owner/setup",
        json={"email": "owner-test@example.com", "password": "throwaway-pass-123"},
    )
    assert setup.status_code == 201
    assert setup.json()["user"]["seller_id"] == "AKASH-001"
    assert "password" not in setup.text.lower() or "password_hash" not in setup.text.lower()

    # Password stored as Argon2id hash, never plain text
    with test_env["SessionLocal"]() as db:
        owner = db.query(User).filter(User.seller_id == "AKASH-001").one()
        assert owner.password_hash.startswith("$argon2id$")
        assert "throwaway-pass-123" not in owner.password_hash

    # Second setup rejected
    assert (
        c.post(
            "/api/owner/setup",
            json={"email": "hacker@example.com", "password": "bad-password-999"},
        ).status_code
        == 409
    )

    # Owner analytics counts only REAL sellers: 0 while only AKASH-001 exists,
    # even though the owner manages 15 books.
    analytics = c.get("/api/owner/analytics")
    assert analytics.status_code == 200
    data = analytics.json()
    assert data["totals"]["sellers_count"] == 0
    assert data["totals"]["books_count"] == 15
    assert data["sellers"] == []

    # After a real seller signs up, the count is 1 and the owner is not listed.
    seller = _new_client(test_env["app"])
    s = seller.post(
        "/api/auth/seller-signup",
        json={
            "name": "Ravi Studio",
            "email": "ravi-seller@example.com",
            "password": "password123",
            "city": "Madurai, Tamil Nadu",
            "mobile": "9876543210",
            "owns_rights": True,
        },
    )
    assert s.status_code == 201
    data = c.get("/api/owner/analytics").json()
    assert data["totals"]["sellers_count"] == 1
    assert [x["seller_id"] for x in data["sellers"]] == [s.json()["user"]["seller_id"]]

    my_books = c.get("/api/seller/books")
    assert my_books.status_code == 200
    assert len(my_books.json()["books"]) == 15


def test_forgot_password_never_leaks_otp_issue_39(test_env):
    from app.models import PasswordReset

    c = test_env["client"]
    c.post("/api/auth/signup", json={"name": "Priya Reader", "email": "priya@example.com", "password": "password123"})
    c.post("/api/auth/signout")

    r_real = c.post("/api/auth/forgot-password", json={"email": "priya@example.com"})
    r_fake = c.post("/api/auth/forgot-password", json={"email": "unknown@example.com"})
    assert r_real.status_code == 200
    assert r_fake.status_code == 200
    # Exact neutral response prevents account enumeration AND never returns OTP/token
    assert r_real.json() == r_fake.json()
    assert "otp" not in r_real.json()
    assert "token" not in r_real.json()

    # Captured only in test-only email hook (never in API response)
    outbox = test_env["get_outbox"]()
    assert len(outbox) == 1
    otp = outbox[0].otp
    assert len(otp) == 6 and otp.isdigit()
    assert otp not in r_real.text

    # Stored OTP in DB is hashed, never plaintext
    with test_env["SessionLocal"]() as db:
        row = db.query(PasswordReset).first()
        assert row is not None
        assert row.otp_digest != otp
        assert len(row.otp_digest) == 64

    # Wrong OTP rejected (5 attempts lock it out)
    bad = c.post(
        "/api/auth/reset-password",
        json={"email": "priya@example.com", "otp": "000000" if otp != "000000" else "111111", "new_password": "newpassword123"},
    )
    assert bad.status_code == 400

    # Correct OTP succeeds and invalidates reset code
    ok = c.post(
        "/api/auth/reset-password",
        json={"email": "priya@example.com", "otp": otp, "new_password": "newpassword123"},
    )
    assert ok.status_code == 200
    # Reusing OTP fails
    reuse = c.post(
        "/api/auth/reset-password",
        json={"email": "priya@example.com", "otp": otp, "new_password": "anotherpassword"},
    )
    assert reuse.status_code == 400
    # Can sign in with new password only
    assert c.post("/api/auth/signin", json={"identifier": "priya@example.com", "password": "password123"}).status_code == 401
    assert c.post("/api/auth/signin", json={"identifier": "priya@example.com", "password": "newpassword123"}).status_code == 200


def test_seller_isolation_hidden_book_atomic_delete_and_checkout(test_env):
    app = test_env["app"]
    seller_a = _new_client(app)
    seller_b = _new_client(app)
    buyer = _new_client(app)

    sa = seller_a.post(
        "/api/auth/seller-signup",
        json={
            "name": "Ravi Studio",
            "email": "ravi@example.com",
            "password": "password123",
            "city": "Madurai, Tamil Nadu",
            "mobile": "9876543210",
            "owns_rights": True,
        },
    )
    assert sa.status_code == 201
    sa_id = sa.json()["user"]["seller_id"]
    assert sa_id.startswith("RAVI-")

    sb = seller_b.post(
        "/api/auth/seller-signup",
        json={
            "name": "Kala Press",
            "email": "kala@example.com",
            "password": "password123",
            "city": "Kochi, Kerala",
            "mobile": "9123456789",
            "owns_rights": True,
        },
    )
    assert sb.status_code == 201

    # Seller A creates a book (price <= mrp enforced)
    bad_price = seller_a.post(
        "/api/books",
        json={
            "title": "Bad Price",
            "author": "Ravi",
            "category": "Fiction",
            "shelf": "new",
            "language": "English",
            "format": "PDF",
            "pages": 80,
            "mrp": 199,
            "price": 299,
            "description": "Invalid price higher than MRP.",
            "owns_rights": True,
            "sample_pages": [
                {"heading": "P1", "text": "T1"},
                {"heading": "P2", "text": "T2"},
                {"heading": "P3", "text": "T3"},
            ],
        },
    )
    assert bad_price.status_code == 422

    # Extra unknown field rejected (strict schema)
    extra = seller_a.post(
        "/api/books",
        json={
            "title": "Injected",
            "author": "Ravi",
            "category": "Fiction",
            "shelf": "new",
            "language": "English",
            "format": "PDF",
            "pages": 80,
            "mrp": 299,
            "price": 199,
            "description": "Desc",
            "owns_rights": True,
            "role": "owner",
            "sample_pages": [
                {"heading": "P1", "text": "T1"},
                {"heading": "P2", "text": "T2"},
                {"heading": "P3", "text": "T3"},
            ],
        },
    )
    assert extra.status_code == 422

    created = seller_a.post(
        "/api/books",
        json={
            "title": "Temple Bells at Dawn",
            "author": "Ravi Kumar",
            "category": "Fiction",
            "shelf": "new",
            "language": "English",
            "format": "PDF",
            "pages": 120,
            "mrp": 399,
            "price": 299,
            "description": "A short quiet story from Madurai.",
            "owns_rights": True,
            "sample_pages": [
                {"heading": "Page 1", "text": "Opening lines."},
                {"heading": "Page 2", "text": "Second page."},
                {"heading": "Page 3", "text": "Third page."},
            ],
        },
    )
    assert created.status_code == 201
    book_id = created.json()["book"]["id"]

    # Upload a tiny valid PDF to Seller A's book
    pdf_bytes = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
    up = seller_a.post(
        f"/api/uploads/{book_id}/pdf",
        files={"file": ("temple.pdf", pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 200

    # Seller B CANNOT edit, hide, or delete Seller A's book
    assert seller_b.patch(f"/api/books/{book_id}", json={"price": 1}).status_code == 403
    assert seller_b.patch(f"/api/books/{book_id}/visibility", json={"is_hidden": True}).status_code == 403
    assert seller_b.delete(f"/api/books/{book_id}").status_code == 403

    # Buyer signs up, CANNOT download full PDF before buying
    buyer.post("/api/auth/signup", json={"name": "Meera Nair", "email": "meera@example.com", "password": "password123"})
    assert buyer.get(f"/api/uploads/{book_id}/pdf").status_code == 403

    # Non-owner buyer CANNOT review book before buying
    assert buyer.post(f"/api/reviews/{book_id}", json={"rating": 5, "comment": "Nice"}).status_code == 403

    # Hide book -> cannot buy hidden book
    assert seller_a.patch(f"/api/books/{book_id}/visibility", json={"is_hidden": True}).status_code == 200
    assert buyer.post(
        "/api/checkout/demo",
        json={"book_ids": [book_id], "buyer_name": "Meera Nair", "buyer_email": "meera@example.com", "buyer_address": "Chennai"},
    ).status_code == 400

    # Unhide -> buy book (20/80 commission calculated server-side: ₹299 -> Medhira ₹60, seller ₹239)
    assert seller_a.patch(f"/api/books/{book_id}/visibility", json={"is_hidden": False}).status_code == 200
    order = buyer.post(
        "/api/checkout/demo",
        json={"book_ids": [book_id], "buyer_name": "Meera Nair", "buyer_email": "meera@example.com", "buyer_address": "Chennai"},
    )
    assert order.status_code == 201
    o = order.json()["order"]
    assert o["total_amount"] == 299
    assert o["items"][0]["commission_20"] == 60
    assert o["items"][0]["seller_share_80"] == 239

    # Already owned -> cannot buy again
    dup = buyer.post(
        "/api/checkout/demo",
        json={"book_ids": [book_id], "buyer_name": "Meera Nair", "buyer_email": "meera@example.com", "buyer_address": "Chennai"},
    )
    assert dup.status_code == 409

    # Buyer CAN now download full PDF and review book
    dl = buyer.get(f"/api/uploads/{book_id}/pdf")
    assert dl.status_code == 200 and dl.content == pdf_bytes
    rev = buyer.post(f"/api/reviews/{book_id}", json={"rating": 5, "comment": "Warm and vivid story!"})
    assert rev.status_code == 200
    revs = buyer.get(f"/api/reviews/{book_id}")
    assert revs.status_code == 200
    assert revs.json()["count"] == 1
    assert revs.json()["average"] == 5.0
    assert revs.json()["reviews"][0]["comment"] == "Warm and vivid story!"

    # Seller A deletes the book -> disappears from store, CANNOT be bought by new buyer,
    # BUT existing buyer KEEPS it in My Library and can STILL download its PDF (Issue #30 & #41)!
    assert seller_a.delete(f"/api/books/{book_id}").status_code == 200
    assert buyer.get(f"/api/books/{book_id}").status_code == 404
    lib = buyer.get("/api/library").json()["entries"]
    assert any(e["book"]["id"] == book_id for e in lib)
    assert buyer.get(f"/api/uploads/{book_id}/pdf").status_code == 200

    # Private feedback: Seller A submits, Seller B CANNOT read owner inbox
    fb = seller_a.post("/api/seller/feedback", json={"message": "Dashboard feels fast!"})
    assert fb.status_code == 201
    assert seller_a.get("/api/owner/feedback").status_code == 403
    assert seller_b.get("/api/owner/feedback").status_code == 403

    # Razorpay stub endpoint ready for Issue #34
    rzp = buyer.get("/api/payments/razorpay/status")
    assert rzp.status_code == 200
    assert rzp.json()["configured"] is False
    assert rzp.json()["mode"] == "test"


def _make_plain_app(tmp_path: Path, monkeypatch, *, enable_test_outbox: bool):
    """Build a second app instance on its own DB (e.g. with email disabled)."""
    from app.database import Base, create_app_engine, make_session_factory
    from app.main import create_app
    from app.seed import seed_sample_books

    db_file = tmp_path / f"plain_{enable_test_outbox}.db"
    upload_dir = tmp_path / f"plain_uploads_{enable_test_outbox}"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("COOKIE_SECURE", "false")
    monkeypatch.setenv("OWNER_SETUP_KEY", "")
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("SMTP_HOST", raising=False)
    engine = create_app_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)
    SessionLocal = make_session_factory(engine)
    with SessionLocal() as db:
        seed_sample_books(db)
    app = create_app(engine=engine, session_factory=SessionLocal, enable_test_outbox=enable_test_outbox)
    return app, engine, SessionLocal, upload_dir


def test_forgot_password_send_failure_surfaces_error(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Issue #61: when the reset email cannot be sent, say so (503) instead of
    claiming it was sent. Unknown emails still get the neutral 200."""
    app, engine, _sl, _up = _make_plain_app(tmp_path, monkeypatch, enable_test_outbox=False)
    try:
        c = TestClient(app)
        c.post("/api/auth/signup", json={"name": "Priya Reader", "email": "priya@example.com", "password": "password123"})
        failed = c.post("/api/auth/forgot-password", json={"email": "priya@example.com"})
        assert failed.status_code == 503
        assert "otp" not in failed.text.lower()
        unknown = c.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
        assert unknown.status_code == 200
        assert unknown.json()["message"].startswith("If an account exists")
    finally:
        engine.dispose()


def test_auth_rate_limits(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Sign-in guessing and OTP re-request loops are capped (429)."""
    app, engine, _sl, _up = _make_plain_app(tmp_path, monkeypatch, enable_test_outbox=True)
    try:
        c = TestClient(app)
        for _ in range(10):
            assert c.post("/api/auth/signin", json={"identifier": "x@example.com", "password": "wrong"}).status_code == 401
        assert c.post("/api/auth/signin", json={"identifier": "x@example.com", "password": "wrong"}).status_code == 429
        for _ in range(5):
            assert c.post("/api/auth/forgot-password", json={"email": "probe@example.com"}).status_code == 200
        assert c.post("/api/auth/forgot-password", json={"email": "probe@example.com"}).status_code == 429
    finally:
        engine.dispose()


def test_change_password_revokes_other_sessions(test_env):
    app = test_env["app"]
    c1 = _new_client(app)
    c2 = _new_client(app)
    assert c1.post("/api/auth/signup", json={"name": "Priya Reader", "email": "priya@example.com", "password": "password123"}).status_code == 201
    assert c2.post("/api/auth/signin", json={"identifier": "priya@example.com", "password": "password123"}).status_code == 200
    assert c1.get("/api/auth/me").json()["user"] is not None
    assert c2.get("/api/auth/me").json()["user"] is not None
    assert c1.post("/api/auth/change-password", json={"current_password": "password123", "new_password": "newpassword123"}).status_code == 200
    # The changer stays signed in; the other session is dead.
    assert c1.get("/api/auth/me").json()["user"] is not None
    assert c2.get("/api/auth/me").json()["user"] is None


def test_upload_cover_validates_magic_bytes_and_replaces_cleanly(test_env):
    app = test_env["app"]
    upload_dir = test_env["upload_dir"]
    seller = _new_client(app)
    assert seller.post(
        "/api/auth/seller-signup",
        json={"name": "Asha Books", "email": "asha@example.com", "password": "password123", "city": "Chennai, Tamil Nadu", "mobile": "9876543210", "owns_rights": True},
    ).status_code == 201
    created = seller.post(
        "/api/books",
        json={"title": "Cover Test", "author": "Asha", "category": "Fiction", "shelf": "new", "language": "English", "format": "PDF", "pages": 10, "mrp": 200, "price": 150, "description": "Test.", "owns_rights": True, "sample_pages": [{"heading": "P1", "text": "T1"}]},
    )
    assert created.status_code == 201
    bid = created.json()["book"]["id"]

    # Fake image bytes with an image content type are rejected.
    fake = seller.post(f"/api/uploads/{bid}/cover", files={"file": ("cover.png", b"not an image at all", "image/png")})
    assert fake.status_code == 400
    # Oversize cover is rejected with 413.
    big_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * (2 * 1024 * 1024)
    big = seller.post(f"/api/uploads/{bid}/cover", files={"file": ("big.png", big_png, "image/png")})
    assert big.status_code == 413
    # Oversize PDF is rejected with 413.
    big_pdf = b"%PDF-1.4\n" + b"\x00" * (10 * 1024 * 1024)
    bigp = seller.post(f"/api/uploads/{bid}/pdf", files={"file": ("big.pdf", big_pdf, "application/pdf")})
    assert bigp.status_code == 413

    tiny_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    assert seller.post(f"/api/uploads/{bid}/cover", files={"file": ("c1.png", tiny_png, "image/png")}).status_code == 200
    assert len(list(upload_dir.glob("cover-*"))) == 1
    # Replacing the cover deletes the old file instead of orphaning it.
    assert seller.post(f"/api/uploads/{bid}/cover", files={"file": ("c2.png", tiny_png, "image/png")}).status_code == 200
    assert len(list(upload_dir.glob("cover-*"))) == 1


def test_owner_can_hide_and_delete_any_sellers_book(test_env):
    app = test_env["app"]
    owner = _new_client(app)
    seller = _new_client(app)
    buyer = _new_client(app)
    assert owner.post("/api/owner/setup", json={"email": "owner@example.com", "password": "throwaway-owner-123"}).status_code == 201
    assert seller.post(
        "/api/auth/seller-signup",
        json={"name": "Ravi Studio", "email": "ravi@example.com", "password": "password123", "city": "Madurai, Tamil Nadu", "mobile": "9876543210", "owns_rights": True},
    ).status_code == 201
    created = seller.post(
        "/api/books",
        json={"title": "Temple Bells", "author": "Ravi", "category": "Fiction", "shelf": "new", "language": "English", "format": "PDF", "pages": 90, "mrp": 399, "price": 299, "description": "Story.", "owns_rights": True, "sample_pages": [{"heading": "P1", "text": "T1"}]},
    )
    assert created.status_code == 201
    bid = created.json()["book"]["id"]
    assert buyer.post("/api/auth/signup", json={"name": "Meera Nair", "email": "meera@example.com", "password": "password123"}).status_code == 201
    assert buyer.post(
        "/api/checkout/demo",
        json={"book_ids": [bid], "buyer_name": "Meera Nair", "buyer_email": "meera@example.com", "buyer_address": "Chennai"},
    ).status_code == 201

    # Sellers cannot use the owner moderation endpoints.
    assert seller.patch(f"/api/owner/books/{bid}/visibility", json={"is_hidden": True}).status_code == 403
    assert seller.delete(f"/api/owner/books/{bid}").status_code == 403

    # Owner hides: gone from the public store, buyer keeps it in the library.
    assert owner.patch(f"/api/owner/books/{bid}/visibility", json={"is_hidden": True}).status_code == 200
    assert buyer.get(f"/api/books/{bid}").status_code == 404
    assert any(e["book"]["id"] == bid for e in buyer.get("/api/library").json()["entries"])
    assert owner.patch(f"/api/owner/books/{bid}/visibility", json={"is_hidden": False}).status_code == 200
    assert buyer.get(f"/api/books/{bid}").status_code == 200

    # Owner deletes: gone from the store, buyer STILL keeps it in the library.
    assert owner.delete(f"/api/owner/books/{bid}").status_code == 200
    assert buyer.get(f"/api/books/{bid}").status_code == 404
    assert any(e["book"]["id"] == bid for e in buyer.get("/api/library").json()["entries"])
    assert owner.delete(f"/api/owner/books/{bid}").status_code == 404


def test_seed_restores_deleted_sample_book(test_env):
    c = test_env["client"]
    assert c.post("/api/owner/setup", json={"email": "owner@example.com", "password": "throwaway-owner-123"}).status_code == 201
    assert c.delete("/api/books/b01").status_code == 200
    assert c.get("/api/books/b01").status_code == 404
    from app.seed import seed_sample_books

    with test_env["SessionLocal"]() as db:
        assert seed_sample_books(db) >= 1
    assert c.get("/api/books/b01").status_code == 200
    assert c.get("/api/books/b01").json()["book"]["price"] == 299


def test_settings_empty_smtp_port_falls_back(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("SMTP_PORT", "")
    from app.config import load_settings

    assert load_settings().smtp_port == 587
    monkeypatch.setenv("SMTP_PORT", "not-a-port")
    assert load_settings().smtp_port == 587


def test_production_without_database_url_fails_fast(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    from app.config import load_settings

    with pytest.raises(RuntimeError):
        load_settings()


def test_seller_shop_details_and_privacy_issue_80(test_env):
    c = test_env["client"]
    app = test_env["app"]
    SessionLocal = test_env["SessionLocal"]

    # 1. Seller signs up with shop name + address
    seller = _new_client(app)
    res = seller.post(
        "/api/auth/seller-signup",
        json={
            "name": "Priya Raman",
            "shop_name": "Priya Book House",
            "address": "12 Temple Street, Madurai, Tamil Nadu 625001",
            "city": "Madurai, Tamil Nadu",
            "mobile": "9876543210",
            "email": "priya-shop@example.com",
            "password": "password123",
            "owns_rights": True,
        },
    )
    assert res.status_code == 201
    seller_user = res.json()["user"]
    assert seller_user["shop_name"] == "Priya Book House"
    assert seller_user["address"] == "12 Temple Street, Madurai, Tamil Nadu 625001"

    # Publish a book -> public book page shows shop name, seller name, Seller ID, address — NEVER email/mobile
    created = seller.post(
        "/api/books",
        json={
            "title": "Madurai Mornings",
            "author": "Priya Raman",
            "category": "Fiction",
            "shelf": "new",
            "language": "English",
            "format": "PDF",
            "pages": 80,
            "mrp": 250,
            "price": 199,
            "description": "A short story collection.",
            "owns_rights": True,
            "sample_pages": [{"heading": "Ch 1", "text": "Dawn at the gopuram."}],
        },
    )
    assert created.status_code == 201
    bid = created.json()["book"]["id"]
    pub = c.get(f"/api/books/{bid}").json()["book"]["seller"]
    assert pub["shop_name"] == "Priya Book House"
    assert pub["name"] == "Priya Raman"
    assert pub["seller_id"] == seller_user["seller_id"]
    assert pub["address"] == "12 Temple Street, Madurai, Tamil Nadu 625001"
    assert "email" not in pub and "mobile" not in pub
    assert "priya-shop@example.com" not in str(pub)
    assert "9876543210" not in str(pub)

    # 2. Seller edits shop name & address from dashboard -> book updates immediately
    upd = seller.patch(
        "/api/seller/profile",
        json={
            "shop_name": "Priya Heritage Books",
            "address": "45 West Masi Street, Madurai, Tamil Nadu 625001",
            "city": "Madurai, Tamil Nadu",
        },
    )
    assert upd.status_code == 200
    pub2 = c.get(f"/api/books/{bid}").json()["book"]["seller"]
    assert pub2["shop_name"] == "Priya Heritage Books"
    assert pub2["address"] == "45 West Masi Street, Madurai, Tamil Nadu 625001"

    # 3. AKASH-001 setting shop details updates b01 while keeping b02's invented display details
    owner = _new_client(app)
    assert owner.post("/api/owner/setup", json={"email": "owner80@example.com", "password": "ownerpass123"}).status_code == 201
    ow_upd = owner.patch(
        "/api/seller/profile",
        json={
            "shop_name": "Medhira Owner Shelf",
            "address": "9 Example Lane, Mylapore, Chennai, Tamil Nadu 600004",
        },
    )
    assert ow_upd.status_code == 200
    b01 = c.get("/api/books/b01").json()["book"]["seller"]
    b02 = c.get("/api/books/b02").json()["book"]["seller"]
    assert b01["shop_name"] == "Medhira Owner Shelf"
    assert b01["address"] == "9 Example Lane, Mylapore, Chennai, Tamil Nadu 600004"
    assert b02["name"] == "Deccan Desk Press"
    assert b02["shop_name"] == "Deccan Desk Bookshop"

    # 4. Seeder backfills empty shop details on existing live sample books without overwriting saved values
    from app.models import Book
    from app.seed import seed_sample_books

    with SessionLocal() as db:
        row_b02 = db.get(Book, "b02")
        row_b02.display_shop_name = None
        row_b02.display_address = None
        db.commit()
        seed_sample_books(db)
        db.refresh(row_b02)
        assert row_b02.display_shop_name == "Deccan Desk Bookshop"
        assert row_b02.display_address
        row_b01 = db.get(Book, "b01")
        assert row_b01.display_shop_name == "Medhira Owner Shelf"
