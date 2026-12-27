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
    assert compute_razorpay_split(299) == (6, 59, 234)
    # Standard half-up rounding (Issue #66): ₹25 * 0.02 = 0.5 -> 1; ₹125 * 0.02 = 2.5 -> 3
    assert compute_razorpay_split(25) == (1, 5, 19)
    assert compute_razorpay_split(125) == (3, 24, 98)

    for price in (1, 25, 49, 99, 125, 149, 199, 249, 299, 499, 999):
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

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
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

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        counter["n"] += 1
        return {"id": f"order_test_{counter['n']:03d}", "amount": amount_paise, "currency": currency, "status": "created"}

    def fake_fetch_payment(cfg, *, payment_id):
        return {
            "id": payment_id,
            "order_id": "order_test_003",
            "amount": 29900,
            "currency": "INR",
            "status": "captured",
        }

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    monkeypatch.setattr("app.main.fetch_razorpay_payment", fake_fetch_payment)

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

        # Wildcard characters in order_id must NOT broaden the lookup
        assert buyer.post(
            "/api/checkout/razorpay/verify",
            json={
                "razorpay_order_id": "order_test_%",
                "razorpay_payment_id": "pay_wild_001",
                "razorpay_signature": "deadbeef",
            },
        ).status_code == 404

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
        lib_entries = buyer.get("/api/library").json()["entries"]
        assert len(lib_entries) == 1
        assert lib_entries[0]["payment_provider"] == "razorpay"
        assert lib_entries[0]["order_status"] == "paid"
        assert lib_entries[0]["order_code"] == order_data["order_code"]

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


def test_verify_confirms_capture_amount_and_recovers_failed_orders(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    from app.razorpay_service import RazorpayError

    counter = {"n": 0}
    fetch_state = {"behavior": "captured", "amount": 29900, "order_id": "order_rec_001"}

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        counter["n"] += 1
        return {"id": f"order_rec_{counter['n']:03d}", "amount": amount_paise, "currency": currency, "status": "created"}

    def fake_fetch_payment(cfg, *, payment_id):
        if fetch_state["behavior"] == "error":
            raise RazorpayError("Temporary network issue")
        return {
            "id": payment_id,
            "order_id": fetch_state["order_id"],
            "amount": fetch_state["amount"],
            "currency": "INR",
            "status": fetch_state["behavior"],
        }

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    monkeypatch.setattr("app.main.fetch_razorpay_payment", fake_fetch_payment)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, _, book_id = _setup_owner_seller_and_299_book(app)
        buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201

        o1 = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        sig1 = _make_signature(FAKE_TEST_SECRET, o1["razorpay_order_id"], "pay_rec_001")

        # 1. Transient Razorpay API error -> 502, order stays pending (not killed!)
        fetch_state["behavior"] = "error"
        assert buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": o1["razorpay_order_id"], "razorpay_payment_id": "pay_rec_001", "razorpay_signature": sig1},
        ).status_code == 502
        assert owner.get("/api/owner/orders").json()["orders"][0]["status"] == "pending"

        # 2. Authorized (not yet captured) -> 409, order stays pending
        fetch_state["behavior"] = "authorized"
        assert buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": o1["razorpay_order_id"], "razorpay_payment_id": "pay_rec_001", "razorpay_signature": sig1},
        ).status_code == 409
        assert owner.get("/api/owner/orders").json()["orders"][0]["status"] == "pending"
        assert buyer.get("/api/library").json()["entries"] == []

        # 3. Amount mismatch -> 400, marked failed, zero library entry
        fetch_state["behavior"] = "captured"
        fetch_state["amount"] = 100
        assert buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": o1["razorpay_order_id"], "razorpay_payment_id": "pay_rec_001", "razorpay_signature": sig1},
        ).status_code == 400
        assert owner.get("/api/owner/orders").json()["orders"][0]["status"] == "failed"
        assert buyer.get("/api/library").json()["entries"] == []

        # 4. Recovery: once valid signature + captured payment + exact amount are confirmed,
        #    even the previously failed order completes cleanly!
        fetch_state["amount"] = 29900
        rec = buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": o1["razorpay_order_id"], "razorpay_payment_id": "pay_rec_001", "razorpay_signature": sig1},
        )
        assert rec.status_code == 200
        assert rec.json()["order"]["status"] == "paid"
        assert len(buyer.get("/api/library").json()["entries"]) == 1
    finally:
        engine.dispose()


def test_duplicate_payment_triggers_refund_and_missing_secret_returns_503(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    counter = {"n": 0}
    refunds = []

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        counter["n"] += 1
        return {"id": f"order_dup_{counter['n']:03d}", "amount": amount_paise, "currency": currency, "status": "created"}

    def fake_fetch_payment(cfg, *, payment_id):
        oid = "order_dup_001" if payment_id == "pay_dup_001" else "order_dup_002"
        return {"id": payment_id, "order_id": oid, "amount": 29900, "currency": "INR", "status": "captured"}

    def fake_refund(cfg, *, payment_id, amount_paise, notes=None):
        refunds.append({"payment_id": payment_id, "amount_paise": amount_paise})
        return {"id": "rfnd_test_001", "status": "processed"}

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    monkeypatch.setattr("app.main.fetch_razorpay_payment", fake_fetch_payment)
    monkeypatch.setattr("app.main.refund_razorpay_payment", fake_refund)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, _, book_id = _setup_owner_seller_and_299_book(app)
        buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201

        # Race: two pending orders created before either completes
        o1 = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        o2 = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()

        sig1 = _make_signature(FAKE_TEST_SECRET, o1["razorpay_order_id"], "pay_dup_001")
        assert buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": o1["razorpay_order_id"], "razorpay_payment_id": "pay_dup_001", "razorpay_signature": sig1},
        ).status_code == 200

        # Second captured payment hits already-owned guard -> automatic test-mode refund initiated!
        sig2 = _make_signature(FAKE_TEST_SECRET, o2["razorpay_order_id"], "pay_dup_002")
        dup = buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": o2["razorpay_order_id"], "razorpay_payment_id": "pay_dup_002", "razorpay_signature": sig2},
        )
        assert dup.status_code == 409
        assert "rfnd_test_001" in dup.json()["detail"]
        assert refunds == [{"payment_id": "pay_dup_002", "amount_paise": 29900}]
        assert len(buyer.get("/api/library").json()["entries"]) == 1
        orders = {o["order_code"]: o for o in owner.get("/api/owner/orders").json()["orders"]}
        assert orders[o2["order_code"]]["payment_ref"] == "order_dup_002|pay_dup_002|refunded:rfnd_test_001"

        # Verify on server without secret returns 503 (never marks order failed)
        app_nosec, eng2, _ = _build_app(tmp_path / "nosec", key_id=FAKE_TEST_KEY_ID, secret="")
        c2 = TestClient(app_nosec)
        assert c2.post("/api/auth/signup", json={"name": "Asha", "email": "asha@example.com", "password": "password123"}).status_code == 201
        res_503 = c2.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": "order_any_001", "razorpay_payment_id": "pay_any_001", "razorpay_signature": "sig"},
        )
        assert res_503.status_code == 503
        eng2.dispose()
    finally:
        engine.dispose()


def test_rate_limit_and_non_json_200_from_razorpay(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    import httpx
    from app.config import Settings
    from app.razorpay_service import RazorpayError, create_razorpay_order

    # 1. Non-JSON 200 from Razorpay raises clean RazorpayError instead of escaping as 500
    def fake_bad_json_post(url, auth, json, timeout):
        return httpx.Response(200, text="<html>upstream glitch</html>", request=httpx.Request("POST", url))

    monkeypatch.setattr("app.razorpay_service.httpx.post", fake_bad_json_post)
    cfg = Settings(
        database_url="sqlite:///:memory:",
        cors_origins=[],
        cookie_secure=False,
        owner_setup_key="",
        upload_dir=tmp_path,
        smtp_host="",
        smtp_port=587,
        smtp_user="",
        smtp_password="",
        smtp_from="",
        resend_api_key="",
        razorpay_key_id=FAKE_TEST_KEY_ID,
        razorpay_key_secret=FAKE_TEST_SECRET,
    )
    with pytest.raises(RazorpayError):
        create_razorpay_order(cfg, amount_paise=29900, receipt="MED-123")

    # 2. Rate limit on create-order (10 per 15 min per user -> 11th returns 429)
    n = {"v": 0}

    def fake_ok_create(c, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        n["v"] += 1
        return {"id": f"order_rl_{n['v']:03d}", "amount": amount_paise, "currency": currency, "status": "created"}

    monkeypatch.setattr("app.main.create_razorpay_order", fake_ok_create)
    app, engine, _ = _build_app(tmp_path / "rl")
    try:
        buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201
        statuses = [
            buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": ["b01"], "buyer_address": "Chennai"}).status_code
            for _ in range(11)
        ]
        assert statuses[:10] == [201] * 10
        assert statuses[10] == 429
    finally:
        engine.dispose()


def test_razorpay_route_linked_account_and_transfer_status_issue_82(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    captured_transfers = []
    transfer_state = {"status": "pending", "id": "trf_route_001"}

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        captured_transfers.append(transfers)
        return {"id": "order_route_001", "amount": amount_paise, "currency": currency, "status": "created"}

    def fake_fetch_payment(cfg, *, payment_id):
        return {
            "id": payment_id,
            "order_id": "order_route_001",
            "amount": 29900,
            "currency": "INR",
            "status": "captured",
        }

    def fake_fetch_transfers(cfg, *, payment_id):
        return [
            {
                "id": transfer_state["id"],
                "recipient": "acc_RaviTest001",
                "status": transfer_state["status"],
            }
        ]

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    monkeypatch.setattr("app.main.fetch_razorpay_payment", fake_fetch_payment)
    monkeypatch.setattr("app.main.fetch_razorpay_payment_transfers", fake_fetch_transfers)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, seller, book_id = _setup_owner_seller_and_299_book(app)
        seller_2 = TestClient(app)
        assert seller_2.post(
            "/api/auth/seller-signup",
            json={
                "name": "Kala Press",
                "email": "kala@example.com",
                "password": "password123",
                "city": "Kochi",
                "mobile": "9123456780",
                "owns_rights": True,
            },
        ).status_code == 201

        # Reject bank account numbers, IFSC codes, UPI IDs, and unexpected bank fields!
        for bad_val in ("123456789012", "HDFC0001234", "ravi@upi", "acc_", "acc_bad!"):
            assert seller.patch("/api/seller/payout-account", json={"razorpay_account_id": bad_val}).status_code == 422
        assert seller.patch(
            "/api/seller/payout-account",
            json={"razorpay_account_id": "acc_RaviTest001", "ifsc": "HDFC0001234"},
        ).status_code == 422

        # Save valid Razorpay Route linked account ID (acc_...)
        saved = seller.patch("/api/seller/payout-account", json={"razorpay_account_id": "acc_RaviTest001"})
        assert saved.status_code == 200
        assert saved.json()["user"]["razorpay_account_id"] == "acc_RaviTest001"

        # Another seller cannot steal the same linked account ID
        assert seller_2.patch("/api/seller/payout-account", json={"razorpay_account_id": "acc_RaviTest001"}).status_code == 409

        # Public book responses NEVER expose razorpay_account_id
        buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201
        pub_book = buyer.get(f"/api/books/{book_id}").json()["book"]
        assert "acc_RaviTest001" not in str(pub_book)
        assert "razorpay_account_id" not in pub_book["seller"]

        # Create order sends exact fee-first 80% share (₹299 -> ₹6 fee -> ₹293 net -> ₹234 = 23400 paise)
        created = buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        assert captured_transfers[0] == [
            {
                "account": "acc_RaviTest001",
                "amount": 23400,
                "currency": "INR",
                "notes": {"medhira_order_code": created["order_code"], "seller_id": seller.get("/api/auth/me").json()["user"]["seller_id"]},
                "on_hold": 0,
            }
        ]

        # Verify syncs initial transfer status (pending), then owner refresh updates to processed
        sig = _make_signature(FAKE_TEST_SECRET, "order_route_001", "pay_route_001")
        verified = buyer.post(
            "/api/checkout/razorpay/verify",
            json={"razorpay_order_id": "order_route_001", "razorpay_payment_id": "pay_route_001", "razorpay_signature": sig},
        )
        assert verified.status_code == 200
        assert seller.get("/api/seller/orders").json()["orders"][0]["transfer_status"] == "pending"
        assert seller.get("/api/seller/orders").json()["orders"][0]["transfer_id"] == "trf_route_001"

        transfer_state["status"] = "processed"
        refreshed = owner.post(f"/api/owner/orders/{created['order_code']}/refresh-payouts")
        assert refreshed.status_code == 200
        assert refreshed.json()["items"][0]["transfer_status"] == "processed"

        totals = owner.get("/api/owner/analytics").json()["totals"]
        assert totals["payout_processed_count"] == 1
        assert totals["payout_pending_count"] == 0
        sellers = {s["seller_id"]: s for s in owner.get("/api/owner/analytics").json()["sellers"]}
        ravi_id = seller.get("/api/auth/me").json()["user"]["seller_id"]
        assert sellers[ravi_id]["razorpay_account_id"] == "acc_RaviTest001"

        # Seller can unlink cleanly
        cleared = seller.delete("/api/seller/payout-account")
        assert cleared.status_code == 200
        assert cleared.json()["user"]["razorpay_account_id"] is None
    finally:
        engine.dispose()


def test_concurrent_double_verify_never_refunds_paid_order(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Issue #69: two simultaneous verifies of the same order+payment must both
    succeed (200, paid) with zero refunds and exactly 1 library entry."""
    import threading
    from concurrent.futures import ThreadPoolExecutor

    barrier = threading.Barrier(2, timeout=5.0)
    refunds = []

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        return {"id": "order_race_001", "amount": amount_paise, "currency": currency, "status": "created"}

    def fake_fetch_payment(cfg, *, payment_id):
        # Force both requests past the initial already-paid check at the exact same moment.
        barrier.wait()
        return {
            "id": payment_id,
            "order_id": "order_race_001",
            "amount": 29900,
            "currency": "INR",
            "status": "captured",
        }

    def fake_refund(cfg, *, payment_id, amount_paise, notes=None):
        refunds.append({"payment_id": payment_id, "amount_paise": amount_paise})
        return {"id": "rfnd_race_should_never_happen", "status": "processed"}

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    monkeypatch.setattr("app.main.fetch_razorpay_payment", fake_fetch_payment)
    monkeypatch.setattr("app.main.refund_razorpay_payment", fake_refund)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, _, book_id = _setup_owner_seller_and_299_book(app)
        c1 = TestClient(app)
        assert c1.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201
        cookies = dict(c1.cookies)

        created = c1.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        assert created["razorpay_order_id"] == "order_race_001"
        sig = _make_signature(FAKE_TEST_SECRET, "order_race_001", "pay_race_001")
        payload = {
            "razorpay_order_id": "order_race_001",
            "razorpay_payment_id": "pay_race_001",
            "razorpay_signature": sig,
        }

        def do_verify():
            client = TestClient(app, cookies=cookies)
            resp = client.post("/api/checkout/razorpay/verify", json=payload)
            return resp.status_code, resp.json()

        with ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(do_verify)
            f2 = pool.submit(do_verify)
            r1 = f1.result()
            r2 = f2.result()

        assert refunds == [], f"Unexpected refund on legitimate double-verify: {refunds}"
        assert r1[0] == 200 and r1[1]["order"]["status"] == "paid", r1
        assert r2[0] == 200 and r2[1]["order"]["status"] == "paid", r2
        assert len(c1.get("/api/library").json()["entries"]) == 1
        owner_orders = owner.get("/api/owner/orders").json()["orders"]
        assert len(owner_orders) == 1
        assert owner_orders[0]["status"] == "paid"
        assert owner_orders[0]["payment_ref"] == "order_race_001|pay_race_001"
    finally:
        engine.dispose()


def test_preowned_book_concurrent_double_verify_refunds_only_once(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Issue #71: when the buyer already owns the book before either verify runs,
    two concurrent verifies of the same duplicate order must trigger AT MOST ONE
    refund at Razorpay (even on SQLite without FOR UPDATE row locking)."""
    import threading
    from concurrent.futures import ThreadPoolExecutor

    barrier = threading.Barrier(2, timeout=5.0)
    refunds_lock = threading.Lock()
    refunds = []

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        return {"id": "order_preowned_001", "amount": amount_paise, "currency": currency, "status": "created"}

    def fake_fetch_payment(cfg, *, payment_id):
        barrier.wait()
        return {
            "id": payment_id,
            "order_id": "order_preowned_001",
            "amount": 29900,
            "currency": "INR",
            "status": "captured",
        }

    def fake_refund(cfg, *, payment_id, amount_paise, notes=None):
        with refunds_lock:
            refunds.append({"payment_id": payment_id, "amount_paise": amount_paise})
        return {"id": "rfnd_once_001", "status": "processed"}

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    monkeypatch.setattr("app.main.fetch_razorpay_payment", fake_fetch_payment)
    monkeypatch.setattr("app.main.refund_razorpay_payment", fake_refund)

    app, engine, _ = _build_app(tmp_path)
    try:
        owner, _, book_id = _setup_owner_seller_and_299_book(app)
        c1 = TestClient(app)
        assert c1.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201
        cookies = dict(c1.cookies)

        # Create pending Razorpay order first, then buyer acquires book via demo checkout
        # so the book is pre-owned BEFORE either verify runs.
        created = c1.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).json()
        assert created["razorpay_order_id"] == "order_preowned_001"
        assert c1.post(
            "/api/checkout/demo",
            json={"book_ids": [book_id], "buyer_name": "Meera", "buyer_email": "meera@example.com", "buyer_address": "Chennai"},
        ).status_code == 201

        sig = _make_signature(FAKE_TEST_SECRET, "order_preowned_001", "pay_preowned_001")
        payload = {
            "razorpay_order_id": "order_preowned_001",
            "razorpay_payment_id": "pay_preowned_001",
            "razorpay_signature": sig,
        }

        def do_verify():
            client = TestClient(app, cookies=cookies)
            resp = client.post("/api/checkout/razorpay/verify", json=payload)
            return resp.status_code, resp.json()

        with ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(do_verify)
            f2 = pool.submit(do_verify)
            r1 = f1.result()
            r2 = f2.result()

        assert r1[0] == 409 and r2[0] == 409, (r1, r2)
        assert len(refunds) == 1, f"Expected exactly 1 refund, got {refunds}"
        assert refunds[0] == {"payment_id": "pay_preowned_001", "amount_paise": 29900}
        assert len(c1.get("/api/library").json()["entries"]) == 1
        orders = {o["order_code"]: o for o in owner.get("/api/owner/orders").json()["orders"]}
        assert orders[created["order_code"]]["status"] == "failed"
        assert orders[created["order_code"]]["payment_ref"] == "order_preowned_001|pay_preowned_001|refunded:rfnd_once_001"
    finally:
        engine.dispose()


def test_issue_73_cleanup_guards(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog):
    import logging
    from app.razorpay_service import is_razorpay_test_key

    # 10. Non-empty key body required after rzp_test_ prefix
    assert is_razorpay_test_key("rzp_test_") is False
    assert is_razorpay_test_key("rzp_test_   ") is False
    assert is_razorpay_test_key("rzp_live_abc123") is False
    assert is_razorpay_test_key("rzp_test_abc123") is True

    fake_resp = {"id": "order_bad_amt", "amount": 100, "currency": "INR", "status": "created"}

    def fake_create_order(cfg, *, amount_paise, receipt, currency="INR", notes=None, transfers=None):
        return fake_resp

    monkeypatch.setattr("app.main.create_razorpay_order", fake_create_order)
    app, engine, _ = _build_app(tmp_path)
    try:
        owner, _, book_id = _setup_owner_seller_and_299_book(app)
        buyer = TestClient(app)
        assert buyer.post("/api/auth/signup", json={"name": "Meera", "email": "meera@example.com", "password": "password123"}).status_code == 201

        # 1. Mismatched amount/currency returned by Razorpay -> 502 + rollback
        assert buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).status_code == 502
        fake_resp.update({"id": "order_bad_cur", "amount": 29900, "currency": "USD"})
        assert buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).status_code == 502
        assert owner.get("/api/owner/orders").json()["orders"] == []

        # 6. Fail endpoint logs sanitized reason
        fake_resp.update({"id": "order_ok_fail", "amount": 29900, "currency": "INR"})
        assert buyer.post("/api/checkout/razorpay/create-order", json={"book_ids": [book_id], "buyer_address": "Chennai"}).status_code == 201
        with caplog.at_level(logging.INFO, logger="medhira.api"):
            assert buyer.post(
                "/api/checkout/razorpay/fail",
                json={"razorpay_order_id": "order_ok_fail", "reason": "Closed\nmodal"},
            ).status_code == 200
        assert any("Closed modal" in rec.message for rec in caplog.records)

        # 8. orders_count matches completed orders while all_orders_count includes failed/pending
        totals = owner.get("/api/owner/analytics").json()["totals"]
        assert totals["orders_count"] == 0
        assert totals["all_orders_count"] == 1

        # 7. DB server_default='0' allows raw INSERT omitting gateway_fee
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO order_items "
                    "(order_id, book_id, seller_id, title_snapshot, price_snapshot, commission_20, seller_share_80) "
                    "SELECT id, :bid, 'AKASH-001', 'Raw Book', 100, 20, 80 FROM orders LIMIT 1"
                ),
                {"bid": book_id},
            )
            fee_val = conn.execute(
                text("SELECT gateway_fee FROM order_items WHERE title_snapshot = 'Raw Book'")
            ).scalar_one()
            assert fee_val == 0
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
