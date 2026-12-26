"""Idempotent seeder loading the exact 15 invented sample books (Issue #40 compliant)."""
from __future__ import annotations

import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.config import OWNER_SELLER_ID
from app.models import Book

SEED_PATH = Path(__file__).resolve().parent / "seed_books.json"


def seed_sample_books(db: Session) -> int:
    raw_books = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    inserted = 0
    for item in raw_books:
        existing = db.get(Book, item["id"])
        if existing is not None:
            continue
        seller = item.get("seller") or {}
        # Issue #40: every sample book has a real managing seller_id (AKASH-001),
        # while b02-b15 preserve their original invented buyer-facing seller name/rating/city.
        book = Book(
            id=item["id"],
            seller_id=seller.get("sellerId") or OWNER_SELLER_ID,
            display_seller_name=seller.get("name") or "Medhira Seller",
            display_city=seller.get("city") or "India",
            display_is_new=bool(seller.get("isNew")),
            display_badge=seller.get("badge"),
            display_rating=seller.get("rating"),
            display_rating_count=seller.get("ratingCount"),
            title=item["title"],
            author=item["author"],
            category=item["category"],
            shelf=item.get("shelf") or "new",
            language=item.get("language") or "English",
            format=item.get("format") or "ePub / PDF",
            pages=int(item.get("pages") or 1),
            mrp=int(item["mrp"]),
            price=int(item["price"]),
            description=item["description"],
            cover_url=item.get("cover") or "assets/covers/b01.jpg",
            sample_pages_json=json.dumps(item.get("samplePages") or [], ensure_ascii=False),
            is_sample=True,
            is_hidden=False,
            is_deleted=False,
        )
        db.add(book)
        inserted += 1
    db.commit()
    return inserted
