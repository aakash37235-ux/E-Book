"""Tests for Razorpay TEST-mode checkout (Issue #64 / Issue #34).

Uses mocked Razorpay order creation — zero real network calls, zero live keys.
"""
from __future__ import annotations

import hashlib
import hmac
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

FAKE_TEST_KEY_ID = "rzp_test_fakeKeyForUnitTests"
FAKE_TEST_SECRET = "fake_test_secret_never_real_12345"


def _make_signature(secret: str, order_id: str, payment_id: str) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def _build_app(tmp_path: Path, *, key_id: str = FAKE_TEST_KEY_ID, secret: str = FAKE_TEST_SECRET):
    from app.config import Settings
    from app.database import Base, create_app_engine, make_session_factory
    from app.main import create_app
    from app.seed import seed_sample_books

    db_file = tmp_path / "rzp_test.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    cfg = Settings(
        database_url=f"sqlite:///{db_file}",
        cors_origins=["http://localhost:5173"],
        cookie_secure=False,
        owner_setup_key="",
        upload_dir=upload_dir,
        smtp_host="",
        smtp_port=587,
        smtp_user="",
        smtp_password="",
        smtp_from="",
        resend_api_key="",
        razorpay_key_id=key_id,
        razorpay_key_secret=secret,
        app_env="development",
    )
    engine = create_app_engine(cfg.database_url)
    Base.metadata.create_all(bind=engine)
    SessionLocal = make_session_factory(engine)
    with SessionLocal() as db:
        seed_sample_books(db)
    app = create_app(engine=engine, session_factory=SessionLocal, settings=cfg, enable_test_outbox=True)
    return app, engine, SessionLocal


def _setup_owner_seller_and_299_book(app):
    owner = TestClient(app)
    assert owner.post("/api/owner/setup", json={"email": "owner@example.com", "password": "ownerpass123"}).status_code == 201

    seller = TestClient(app)
    res = seller.post(
        "/api/auth/seller-signup",
        json={
            "name": "Ravi Author",
            "email": "ravi@example.com",
            "password": "sellerpass123",
            "city": "Madurai",
            "mobile": "9876543210",
            "owns_rights": True,
        },
    )
    assert res.status_code == 201

    book_res = seller.post(
        "/api/books",
        json={
            "title": "Kaveri Chronicles",
            "author": "Ravi Author",
            "category": "Fiction",
            "shelf": "new",
            "language": "English",
            "format": "PDF",
            "pages": 120,
            "mrp": 399,
            "price": 299,
            "description": "Test book for Razorpay fee-first split.",
            "owns_rights": True,
            "sample_pages": [{"heading": "Ch 1", "text": "Opening lines."}],
        },
    )
    assert book_res.status_code == 201
    return owner, seller, book_res.json()["book"]["id"]


def test_fee_first_split_math():
    from app.security import compute_razorpay_split

    # Owner example from Issue #64 comment: ₹299 -> ~₹6 fee, ₹293 net -> ₹59 Medhira, ₹234 seller
    fee, comm, share = compute_razorpay_split(299)
    assert (fee, comm, share) == (6, 59, 234)
    assert fee + comm + share == 299

    for price in (1, 49, 99, 149, 199, 249, 499, 999):
        f, c, s = compute_razorpay_split(price)
        assert f >= 0 and c >= 0 and s >= 0
        assert f + c + s == price


def test_status_guards_missing_and_live_keys(tmp_path: Path):
    app_missing, eng1, _ = _build_app(tmp_path / "m", key_id="", secret="")
    c1 = TestClient(app_missing)
    assert c1.get("/api/payments/razorpay/status").json()["configured"] is False
    assert c1.post("/api/auth/signup", json={"name": "Asha", "email": "a@example.com", "password": "password123"}).status_code == 201
    assert c1.post("/api/checkout/razorpay/create-order", json={"book_ids": ["b01"], "buyer_address": "Chennai"}).status_code == 503
    eng1.dispose()

    app_live, eng2, _ = _build_app(tmp_path / "l", key_id="rzp_live_forbidden", secret=FAKE_TEST_SECRET)
    c2 = TestClient(app_live)
    assert c2.get("/api/payments/razorpay/status").json()["configured"] is False
    assert c2.post("/api/auth/signup", json={"name": "Bala", "email": "b@example.com", "password": "password123"}).status_code == 201
    assert c2.post("/api/checkout/razorpay/create-order", json={"book_ids": ["b01"], "buyer_address": "Chennai"}).status_code == 503
    eng2.dispose()


def test_create_order_uses_db_price_and_rejects_unavailable_books(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    captured_calls = []

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None):
        captured_calls.append({"amount_paise": amount_paise, "receipt": receipt, "currency": currency})
        return {"id": "order_test_001", "amount": amount_paise, "currency": currency, "status": "created"}

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, seller, book_id = _setup_owner_seller_and_299_book(app)
        buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201

        # Unauthenticated rejected
        assert TestClient(app).post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).status_code == 401

        # Client trying to sneak in a tampered amount is strictly rejected (422)
        tampered = buyer.post(
            "/api/checkout/razorpay/create-order",
            json={"book_ids": [book_id], "buyer_address": "Chennai", "amount": 100},
        )
        assert tampered.status_code == 422

        # Hidden book rejected (400)
        assert seller.patch(f"/api/books/{book_id}/visibility", json={"is_hidden": True}).status_code == 200
        assert buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).status_code == 400
        assert seller.patch(f"/api/books/{book_id}/visibility", json={"is_hidden": False}).status_code == 200

        # Valid create-order uses DB price (299 INR = 29900 paise) and never leaks secret
        created = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"})
        assert created.status_code == 201
        body = created.json()
        assert body["key_id"] == FAKE_TEST_KEY_ID
        assert body["razorpay_order_id"] == "order_test_001"
        assert body["amount"] == 29900
        assert body["total_amount"] == 299
        assert body["currency"] == "INR"
        assert FAKE_TEST_SECRET not in str(body)
        assert captured_calls[0]["amount_paise"] == 29900

        # Pending order does NOT grant library access, does NOT show in seller orders or owner revenue
        assert buyer.get("/api/library").json()["entries"] == []
        assert seller.get("/api/seller/orders").json()["orders"] == []
        totals = owner.get("/api/owner/analytics").json()["totals"]
        assert totals["total_revenue"] == 0
        assert totals["total_gateway_fee"] == 0

        # Deleted book rejected (400)
        assert seller.delete(f"/api/books/{book_id}").status_code == 200
        assert buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).status_code == 400
    finally:
        engine.dispose()


def test_verify_signature_tamper_valid_idempotency_and_owned_block(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    counter = {"n": 0}

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None):
        counter["n"] += 1
        return {"id": f"order_test_{counter['n']:03d}", "amount": amount_paise, "currency": currency, "status": "created"}

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, seller, book_id = _setup_owner_seller_and_299_book(app)
        buyer = TestClient(app)
        other_buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201
        assert other_buyer.post("/api/auth/signup", json={"name": "Karthik", "email": "karthik@example.com", "password": "password123"}).status_code == 201

        # Order 1: tampered signature -> 400, marked failed, ZERO library access
        o1 = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        assert o1["razorpay_order_id"] == "order_test_001"
        bad = buyer.post(
            "/api/checkout/razorpay/verify",
            json={
                "razorpay_order_id": "order_test_001",
                "razorpay_payment_id": "pay_bad_001",
                "razorpay_signature": "deadbeef_tampered",
            },
        )
        assert bad.status_code == 400
        assert buyer.get("/api/library").json()["entries"] == []
        assert seller.get("/api/seller/orders").json()["orders"] == []
        owner_orders = owner.get("/api/owner/orders").json()["orders"]
        assert owner_orders[0]["status"] == "failed"

        # Order 2: cancel/fail endpoint marks failed with zero library entries
        o2 = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        assert o2["razorpay_order_id"] == "order_test_002"
        # Another buyer cannot mark or verify someone else's order
        assert other_buyer.post("/api/checkout/razorpay/fail", json={"razorpay_order_id": "order_test_002"}).status_code == 404
        assert buyer.post("/api/checkout/razorpay/fail", json={"razorpay_order_id": "order_test_002", "reason": "Closed"}).status_code == 200
        assert buyer.get("/api/library").json()["entries"] == []

        # Order 3: valid signature -> paid, library granted, fee-first 80/20 split recorded
        o3 = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        assert o3["razorpay_order_id"] == "order_test_003"
        sig = _make_signature(FAKE_TEST_SECRET, "order_test_003", "pay_ok_003")

        # Another buyer cannot verify someone else's order even with a real signature
        assert other_buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": "order_test_003", "razorpay_payment_id": "pay_ok_003", "razorpay_signature": sig},
        ).status_code == 404

        ok = buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": "order_test_003", "razorpay_payment_id": "pay_ok_003", "razorpay_signature": sig},
        )
        assert ok.status_code == 200
        order_data = ok.json()["order"]
        assert order_data["status"] == "paid"
        assert order_data["payment_provider"] == "razorpay"
        assert order_data["payment_ref"] == "order_test_003|pay_ok_003"
        assert order_data["gateway_fee_total"] == 6
        assert order_data["items"][0]["gateway_fee"] == 6
        assert order_data["items"][0]["commission_20"] == 59
        assert order_data["items"][0]["seller_share_80"] == 234

        # Double-submit of same valid payment is idempotent (still 1 library entry)
        dup = buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": "order_test_003", "razorpay_payment_id": "pay_ok_003", "razorpay_signature": sig},
        )
        assert dup.status_code == 200
        assert len(buyer.get("/api/library").json()["entries"]) == 1

        # Spoofed bad signature replay cannot downgrade a paid order
        replay = buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": "order_test_003", "razorpay_payment_id": "pay_ok_003", "razorpay_signature": "bad"},
        )
        assert replay.status_code == 400
        assert owner.get("/api/owner/orders").json()["orders"][0]["status"] == "paid"

        # Already-owned book cannot be re-sold via Razorpay
        re_buy = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"})
        assert re_buy.status_code == 409

        # Seller and Owner dashboards show fee, seller earnings, and Medhira share separately
        s_orders = seller.get("/api/seller/orders").json()["orders"]
        assert len(s_orders) == 1
        assert s_orders[0]["price"] == 299
        assert s_orders[0]["gateway_fee"] == 6
        assert s_orders[0]["seller_share_80"] == 234
        assert s_orders[0]["commission_20"] == 59
        assert s_orders[0]["payment_provider"] == "razorpay"

        totals = owner.get("/api/owner/analytics").json()["totals"]
        assert totals["total_revenue"] == 299
        assert totals["total_gateway_fee"] == 6
        assert totals["total_commission"] == 59
        assert totals["total_seller_payout"] == 234
    finally:
        engine.dispose()


def test_schema_migration_adds_gateway_fee_to_existing_table(tmp_path: Path):
    from app.database import create_app_engine, ensure_schema_migrations

    db_file = tmp_path / "legacy.db"
    engine = create_app_engine(f"sqlite:///{db_file}")
    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    "CREATE TABLE order_items ("
                    "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                    "order_id INTEGER NOT NULL, "
                    "book_id VARCHAR(64) NOT NULL, "
                    "seller_id VARCHAR(32) NOT NULL, "
                    "title_snapshot VARCHAR(200) NOT NULL, "
                    "price_snapshot INTEGER NOT NULL, "
                    "commission_20 INTEGER NOT NULL, "
                    "seller_share_80 INTEGER NOT NULL"
                    ")"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO order_items "
                    "(order_id, book_id, seller_id, title_snapshot, price_snapshot, commission_20, seller_share_80) "
                    "VALUES (1, 'b01', 'AKASH-001', 'Old Book', 299, 60, 239)"
                )
            )

        ensure_schema_migrations(engine)
        ensure_schema_migrations(engine)  # Idempotent!

        cols = {c["name"] for c in inspect(engine).get_columns("order_items")}
        assert "gateway_fee" in cols
        with engine.connect() as conn:
            row = conn.execute(text("SELECT price_snapshot, gateway_fee, commission_20, seller_share_80 FROM order_items")).one()
            assert tuple(row) == (299, 0, 60, 239)
    finally:
        engine.dispose()
