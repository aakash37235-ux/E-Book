"""Idempotent seeder loading the exact 15 invented sample books (Issue #40 compliant)."""
from __future__ import annotations

import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.config import OWNER_SELLER_ID
from app.models import Book

SEED_PATH = Path(__file__).resolve().parent / "seed_books.json"


def _seed_int(value, field: str, book_id: str) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        raise ValueError(f"Seed book {book_id} has a bad {field}: {value!r}")


def _apply_seed_fields(book: Book, item: dict) -> None:
    """Copy the seed data onto a book row (used for fresh inserts and restores)."""
    seller = item.get("seller") or {}
    # Issue #40: every sample book has a real managing seller_id (AKASH-001),
    # while b02-b15 preserve their original invented buyer-facing seller name/rating/city.
    book.seller_id = seller.get("sellerId") or OWNER_SELLER_ID
    book.display_seller_name = seller.get("name") or "Medhira Seller"
    book.display_shop_name = seller.get("shopName")
    book.display_address = seller.get("address")
    book.display_city = seller.get("city") or "India"
    book.display_is_new = bool(seller.get("isNew"))
    book.display_badge = seller.get("badge")
    book.display_rating = seller.get("rating")
    book.display_rating_count = seller.get("ratingCount")
    book.title = item["title"]
    book.author = item["author"]
    book.category = item["category"]
    book.shelf = item.get("shelf") or "new"
    book.language = item.get("language") or "English"
    book.format = item.get("format") or "ePub / PDF"
    book.pages = _seed_int(item.get("pages") or 1, "pages", item["id"])
    book.mrp = _seed_int(item["mrp"], "mrp", item["id"])
    book.price = _seed_int(item["price"], "price", item["id"])
    book.description = item["description"]
    book.cover_url = item.get("cover") or "assets/covers/b01.jpg"
    book.sample_pages_json = json.dumps(item.get("samplePages") or [], ensure_ascii=False)
    book.is_sample = True
    book.is_hidden = False
    book.is_deleted = False


def seed_sample_books(db: Session) -> int:
    raw_books = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    inserted = 0
    for item in raw_books:
        existing = db.get(Book, item["id"])
        if existing is not None:
            if existing.is_deleted:
                # A seed book deleted by its seller comes back on re-seed so
                # the store never silently loses one of its 15 sample books.
                # Live books are left alone so seller edits are never clobbered.
                _apply_seed_fields(existing, item)
                inserted += 1
            elif existing.is_sample:
                # Backfill newly added invented shop name/address on existing
                # sample rows without overwriting any saved values.
                seller = item.get("seller") or {}
                if not existing.display_shop_name and seller.get("shopName"):
                    existing.display_shop_name = seller["shopName"]
                if not existing.display_address and seller.get("address"):
                    existing.display_address = seller["address"]
            continue
        book = Book(id=item["id"])
        _apply_seed_fields(book, item)
        db.add(book)
        inserted += 1
    db.commit()
    return inserted
