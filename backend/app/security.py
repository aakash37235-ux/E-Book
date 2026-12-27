"""Password hashing (Argon2id), opaque session digests, and auth helpers."""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError
from fastapi import Response

from app.config import COMMISSION_RATE, RAZORPAY_FEE_RATE, SESSION_COOKIE_NAME, SESSION_TTL_DAYS

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def generate_session_token() -> str:
    return secrets.token_urlsafe(32)


def generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def sha256_digest(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def set_session_cookie(response: Response, raw_token: str, cookie_secure: bool) -> None:
    max_age = SESSION_TTL_DAYS * 24 * 60 * 60
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=cookie_secure,
        max_age=max_age,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")


def session_expiry() -> datetime:
    return datetime.now(timezone.utc) + timedelta(days=SESSION_TTL_DAYS)


def compute_commission_split(price: int) -> tuple[int, int]:
    """Server-side 20% Medhira / 80% seller split for demo orders (no gateway fee)."""
    commission = round(price * COMMISSION_RATE)
    seller_share = price - commission
    return commission, seller_share


def _round_half_up(value: Decimal) -> int:
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def compute_razorpay_split(price: int) -> tuple[int, int, int]:
    """Owner decision (27 Dec 2026): Razorpay ~2% fee comes off FIRST, then
    the remaining net amount is split 20% Medhira / 80% seller.

    Uses standard half-up rupee rounding (e.g. ₹25 -> ₹1 fee, ₹125 -> ₹3 fee,
    ₹299 -> ₹6 fee, ₹293 net -> ₹59 Medhira, ₹234 seller).
    Guarantees gateway_fee + commission_20 + seller_share_80 == price.
    """
    price_dec = Decimal(price)
    gateway_fee = _round_half_up(price_dec * Decimal(str(RAZORPAY_FEE_RATE)))
    net = price - gateway_fee
    commission = _round_half_up(Decimal(net) * Decimal(str(COMMISSION_RATE)))
    seller_share = net - commission
    return gateway_fee, commission, seller_share
