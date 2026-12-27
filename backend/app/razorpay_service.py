"""Minimal Razorpay TEST-mode REST helper using httpx + stdlib HMAC-SHA256.

Zero new dependencies, zero live-mode keys permitted, zero secrets logged.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import re

import httpx

from app.config import Settings

logger = logging.getLogger("medhira.razorpay")

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"
RAZORPAY_ORDERS_URL = f"{RAZORPAY_API_BASE}/orders"
_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_]{3,100}$")
_TEST_KEY_RE = re.compile(r"^rzp_test_[A-Za-z0-9]+$")


class RazorpayError(RuntimeError):
    """Raised when Razorpay configuration is invalid or the API fails."""


def is_razorpay_configured(cfg: Settings) -> bool:
    return bool(cfg.razorpay_key_id and cfg.razorpay_key_secret)


def is_razorpay_test_key(key_id: str) -> bool:
    return bool(_TEST_KEY_RE.fullmatch(str(key_id or "").strip()))


def _require_test_credentials(cfg: Settings) -> None:
    if not is_razorpay_configured(cfg):
        raise RazorpayError("Razorpay test keys are not configured on the server.")
    if not is_razorpay_test_key(cfg.razorpay_key_id):
        # Safety lock for Issue #64 / Issue #34 Stage 1: never allow live keys here.
        raise RazorpayError("Only Razorpay test-mode keys (rzp_test_...) are permitted right now.")


def _parse_json_dict(resp: httpx.Response, action: str) -> dict:
    try:
        data = resp.json()
    except ValueError as exc:
        logger.error("razorpay_%s_invalid_json status=%s", action, resp.status_code)
        raise RazorpayError("Razorpay returned an unreadable response. Please try again.") from exc
    if not isinstance(data, dict):
        logger.error("razorpay_%s_unexpected_payload status=%s", action, resp.status_code)
        raise RazorpayError("Razorpay returned an unexpected response. Please try again.")
    return data


def create_razorpay_order(
    cfg: Settings,
    *,
    amount_paise: int,
    receipt: str,
    currency: str = "INR",
    notes: dict[str, str] | None = None,
    transfers: list[dict] | None = None,
) -> dict:
    """Create a Razorpay order in TEST mode only. Never logs credentials.

    When `transfers` is supplied (Razorpay Route), splits the net seller share
    automatically to each seller's linked account (acc_...).
    """
    _require_test_credentials(cfg)
    if amount_paise < 100:
        raise RazorpayError("Razorpay requires a minimum order amount of ₹1 (100 paise).")

    payload: dict = {
        "amount": int(amount_paise),
        "currency": currency,
        "receipt": receipt[:40],
        "notes": notes or {},
    }
    if transfers:
        payload["transfers"] = transfers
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
        if transfers:
            raise RazorpayError(
                "Razorpay could not create the Route split order. Make sure Razorpay Route "
                "is enabled in test mode and the seller's linked account ID (acc_...) is valid."
            )
        raise RazorpayError("Razorpay could not create the payment order. Please try again.")

    data = _parse_json_dict(resp, "create_order")
    if not data.get("id"):
        logger.error("razorpay_create_order_missing_id")
        raise RazorpayError("Razorpay returned an invalid order response.")
    return data


def fetch_razorpay_payment_transfers(cfg: Settings, *, payment_id: str) -> list[dict]:
    """Fetch Razorpay Route transfer records for a captured payment (TEST mode only)."""
    _require_test_credentials(cfg)
    pid = str(payment_id or "").strip()
    if not _SAFE_ID_RE.match(pid):
        raise RazorpayError("Invalid Razorpay payment ID.")

    try:
        resp = httpx.get(
            f"{RAZORPAY_API_BASE}/payments/{pid}/transfers",
            auth=(cfg.razorpay_key_id, cfg.razorpay_key_secret),
            timeout=15.0,
        )
    except httpx.HTTPError as exc:
        logger.error("razorpay_fetch_transfers_network_error type=%s", type(exc).__name__)
        raise RazorpayError("Could not fetch Razorpay Route transfer status right now.") from exc

    if resp.status_code >= 400:
        logger.error("razorpay_fetch_transfers_failed status=%s", resp.status_code)
        raise RazorpayError("Razorpay could not return Route transfer status right now.")

    data = _parse_json_dict(resp, "fetch_transfers")
    items = data.get("items")
    return items if isinstance(items, list) else []


def fetch_razorpay_payment(cfg: Settings, *, payment_id: str) -> dict:
    """Fetch a Razorpay payment server-side to confirm capture, order_id, currency, and amount."""
    _require_test_credentials(cfg)
    pid = str(payment_id or "").strip()
    if not _SAFE_ID_RE.match(pid):
        raise RazorpayError("Invalid Razorpay payment ID.")

    try:
        resp = httpx.get(
            f"{RAZORPAY_API_BASE}/payments/{pid}",
            auth=(cfg.razorpay_key_id, cfg.razorpay_key_secret),
            timeout=15.0,
        )
    except httpx.HTTPError as exc:
        logger.error("razorpay_fetch_payment_network_error type=%s", type(exc).__name__)
        raise RazorpayError("Could not confirm payment status with Razorpay right now. Please try again.") from exc

    if resp.status_code >= 400:
        logger.error("razorpay_fetch_payment_failed status=%s", resp.status_code)
        raise RazorpayError("Razorpay could not verify this payment right now. Please try again.")

    return _parse_json_dict(resp, "fetch_payment")


def refund_razorpay_payment(
    cfg: Settings,
    *,
    payment_id: str,
    amount_paise: int,
    notes: dict[str, str] | None = None,
) -> dict:
    """Initiate a full TEST-mode refund for a duplicate/unfulfillable captured payment."""
    _require_test_credentials(cfg)
    pid = str(payment_id or "").strip()
    if not _SAFE_ID_RE.match(pid):
        raise RazorpayError("Invalid Razorpay payment ID for refund.")

    try:
        resp = httpx.post(
            f"{RAZORPAY_API_BASE}/payments/{pid}/refund",
            auth=(cfg.razorpay_key_id, cfg.razorpay_key_secret),
            json={"amount": int(amount_paise), "notes": notes or {}},
            timeout=15.0,
        )
    except httpx.HTTPError as exc:
        logger.error("razorpay_refund_network_error type=%s", type(exc).__name__)
        raise RazorpayError("Could not initiate refund with Razorpay right now.") from exc

    if resp.status_code >= 400:
        logger.error("razorpay_refund_failed status=%s", resp.status_code)
        raise RazorpayError("Razorpay declined or could not process the refund.")

    return _parse_json_dict(resp, "refund")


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
