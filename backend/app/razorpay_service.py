"""Minimal Razorpay TEST-mode REST helper using httpx + stdlib HMAC-SHA256.

Zero new dependencies, zero live-mode keys permitted, zero secrets logged.
"""
from __future__ import annotations

import hashlib
import hmac
import logging

import httpx

from app.config import Settings

logger = logging.getLogger("medhira.razorpay")

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"


class RazorpayError(RuntimeError):
    """Raised when Razorpay configuration is invalid or the order API fails."""


def is_razorpay_configured(cfg: Settings) -> bool:
    return bool(cfg.razorpay_key_id and cfg.razorpay_key_secret)


def is_razorpay_test_key(key_id: str) -> bool:
    return str(key_id or "").startswith("rzp_test_")


def create_razorpay_order(
    cfg: Settings,
    *,
    amount_paise: int,
    receipt: str,
    currency: str = "INR",
    notes: dict[str, str] | None = None,
) -> dict:
    """Create a Razorpay order in TEST mode only. Never logs credentials."""
    if not is_razorpay_configured(cfg):
        raise RazorpayError("Razorpay test keys are not configured on the server.")
    if not is_razorpay_test_key(cfg.razorpay_key_id):
        # Safety lock for Issue #64 / Issue #34 Stage 1: never allow live keys here.
        raise RazorpayError("Only Razorpay test-mode keys (rzp_test_...) are permitted right now.")
    if amount_paise < 100:
        raise RazorpayError("Razorpay requires a minimum order amount of ₹1 (100 paise).")

    payload = {
        "amount": int(amount_paise),
        "currency": currency,
        "receipt": receipt[:40],
        "notes": notes or {},
    }
    try:
        resp = httpx.post(
            RAZORPAY_ORDERS_URL,
            auth=(cfg.razorpay_key_id, cfg.razorpay_key_secret),
            json=payload,
            timeout=15.0,
        )
    except httpx.HTTPError as exc:
        logger.error("razorpay_create_order_network_error type=%s", type(exc).__name__)
        raise RazorpayError("Could not reach Razorpay right now. Please try again.") from exc

    if resp.status_code >= 400:
        logger.error("razorpay_create_order_failed status=%s", resp.status_code)
        raise RazorpayError("Razorpay could not create the payment order. Please try again.")

    data = resp.json()
    if not data.get("id"):
        logger.error("razorpay_create_order_missing_id")
        raise RazorpayError("Razorpay returned an invalid order response.")
    return data


def compute_razorpay_signature(secret: str, *, order_id: str, payment_id: str) -> str:
    message = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


def verify_razorpay_signature(
    secret: str,
    *,
    order_id: str,
    payment_id: str,
    signature: str,
) -> bool:
    """Verify Razorpay Checkout HMAC-SHA256 signature in constant time."""
    if not secret or not order_id or not payment_id or not signature:
        return False
    expected = compute_razorpay_signature(secret, order_id=order_id, payment_id=payment_id)
    return hmac.compare_digest(expected, signature.strip())
