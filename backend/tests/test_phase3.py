"""TDD tests for Phase 3 backend endpoints (seller reviews, owner moderation, cover serving, owner setup status)."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def env3(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_p3.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("COOKIE_SECURE", "false")
    monkeypatch.setenv("OWNER_SETUP_KEY", "")

    from app.database import Base, create_app_engine, make_session_factory
    from app.main import create_app
    from app.seed import seed_sample_books

    engine = create_app_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)
    SessionLocal = make_session_factory(engine)
    with SessionLocal() as db:
        seed_sample_books(db)
    app = create_app(engine=engine, session_factory=SessionLocal, enable_test_outbox=True)
    yield app
    engine.dispose()


def test_phase3_cover_seller_reviews_and_owner_moderation(env3):
    owner = TestClient(env3)
    seller_a = TestClient(env3)
    seller_b = TestClient(env3)
    buyer = TestClient(env3)

    # Owner setup-status starts false, flips true after setup (never leaks email!)
    st0 = owner.get("/api/owner/setup-status")
    assert st0.status_code == 200
    assert st0.json() == {"configured": False, "requires_setup_key": False, "setup_allowed": True}

    assert owner.post("/api/owner/setup", json={"email": "owner-p3@example.com", "password": "throwaway-owner-123"}).status_code == 201
    st1 = owner.get("/api/owner/setup-status")
    assert st1.status_code == 200 and st1.json()["configured"] is True
    assert "owner-p3@example.com" not in st1.text

    # Seller A creates book & uploads tiny PNG cover
    assert seller_a.post("/api/auth/seller-signup", json={"name": "Asha Books", "email": "asha@example.com", "password": "password123", "city": "Chennai, Tamil Nadu", "mobile": "9876543210", "owns_rights": True}).status_code == 201
    assert seller_b.post("/api/auth/seller-signup", json={"name": "Balu Books", "email": "balu@example.com", "password": "password123", "city": "Pune, Maharashtra", "mobile": "9123456780", "owns_rights": True}).status_code == 201

    created = seller_a.post(
        "/api/books",
        json={
            "title": "Marina Breeze",
            "author": "Asha",
            "category": "Fiction",
            "shelf": "new",
            "language": "English",
            "format": "PDF",
            "pages": 90,
            "mrp": 300,
            "price": 200,
            "description": "Coastal stories.",
            "owns_rights": True,
            "sample_pages": [{"heading": "P1", "text": "T1"}],
        },
    )
    assert created.status_code == 201
    bid = created.json()["book"]["id"]

    tiny_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    up = seller_a.post(f"/api/uploads/{bid}/cover", files={"file": ("cover.png", tiny_png, "image/png")})
    assert up.status_code == 200
    assert up.json().get("cover_url") == f"/api/uploads/{bid}/cover"

    # Public cover endpoint returns uploaded image
    pub_cover = buyer.get(f"/api/uploads/{bid}/cover")
    assert pub_cover.status_code == 200 and pub_cover.content == tiny_png
    assert buyer.get(f"/api/books/{bid}").json()["book"]["cover_image_url"] == f"/api/uploads/{bid}/cover"

    # Buyer buys book and leaves review
    assert buyer.post("/api/auth/signup", json={"name": "Kavi Reader", "email": "kavi@example.com", "password": "password123"}).status_code == 201
    assert buyer.post("/api/checkout/demo", json={"book_ids": [bid], "buyer_name": "Kavi Reader", "buyer_email": "kavi@example.com", "buyer_address": "Chennai"}).status_code == 201
    assert buyer.post(f"/api/reviews/{bid}", json={"rating": 4, "comment": "Lovely read."}).status_code == 200

    # Seller A sees their own book's review; Seller B sees ZERO reviews (isolated!)
    sa_revs = seller_a.get("/api/seller/reviews")
    assert sa_revs.status_code == 200 and len(sa_revs.json()["reviews"]) == 1
    rev_id = sa_revs.json()["reviews"][0]["id"]
    sb_revs = seller_b.get("/api/seller/reviews")
    assert sb_revs.status_code == 200 and len(sb_revs.json()["reviews"]) == 0

    # Seller A reports review
    assert seller_a.post(f"/api/reviews/{rev_id}/report", json={"reason": "Spam link test"}).status_code == 200

    # Non-owner blocked from owner review/buyer/order/book endpoints
    for path in ["/api/owner/reviews", "/api/owner/buyers", "/api/owner/orders", "/api/owner/books"]:
        assert seller_a.get(path).status_code == 403
        assert buyer.get(path).status_code == 403

    # Owner sees reported review, buyers, orders, books; hides then deletes review
    rep = owner.get("/api/owner/reviews?reported_only=1")
    assert rep.status_code == 200 and len(rep.json()["reviews"]) == 1
    assert len(owner.get("/api/owner/buyers").json()["buyers"]) == 1
    assert len(owner.get("/api/owner/orders").json()["orders"]) == 1
    assert len(owner.get("/api/owner/books").json()["books"]) == 16

    assert owner.patch(f"/api/owner/reviews/{rev_id}", json={"is_hidden": True}).status_code == 200
    assert buyer.get(f"/api/reviews/{bid}").json()["count"] == 0
    assert owner.patch(f"/api/owner/reviews/{rev_id}", json={"is_hidden": False}).status_code == 200
    assert buyer.get(f"/api/reviews/{bid}").json()["count"] == 1
    assert owner.delete(f"/api/owner/reviews/{rev_id}").status_code == 200
    assert owner.get("/api/owner/reviews").json()["reviews"] == []
