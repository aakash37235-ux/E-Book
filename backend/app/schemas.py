"""Strict Pydantic v2 request schemas (reject unexpected fields)."""
from __future__ import annotations

import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


_ROUTE_ACCOUNT_RE = re.compile(r"^acc_[A-Za-z0-9]{4,40}$")


class SellerPayoutAccountRequest(StrictModel):
    razorpay_account_id: str = Field(min_length=8, max_length=64)

    @field_validator("razorpay_account_id")
    @classmethod
    def check_linked_account_id(cls, v: str) -> str:
        val = v.strip()
        if not _ROUTE_ACCOUNT_RE.fullmatch(val):
            raise ValueError(
                "Enter a valid Razorpay Route linked account ID starting with 'acc_' "
                "(for example, acc_Abc123XYZ). Do not enter bank account numbers, IFSC codes, or UPI IDs — "
                "Medhira never stores bank details."
            )
        return val


class SignupRequest(StrictModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class SellerSignupRequest(StrictModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    city: str = Field(min_length=2, max_length=120)
    mobile: str = Field(min_length=10, max_length=20)
    owns_rights: bool

    @field_validator("mobile")
    @classmethod
    def check_mobile_digits(cls, v: str) -> str:
        digits = "".join(ch for ch in v if ch.isdigit())
        if len(digits) < 10 or len(digits) > 15:
            raise ValueError("Mobile number must contain 10 to 15 digits (contact only — no SMS).")
        return digits

    @field_validator("owns_rights")
    @classmethod
    def must_confirm_rights(cls, v: bool) -> bool:
        if not v:
            raise ValueError("You must confirm you own rights to sell your books.")
        return v


class SigninRequest(StrictModel):
    identifier: str = Field(min_length=2, max_length=255)  # Email or Seller ID
    password: str = Field(min_length=1, max_length=128)


class OwnerSetupRequest(StrictModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    setup_key: str = Field(default="", max_length=128)


class ChangePasswordRequest(StrictModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class ForgotPasswordRequest(StrictModel):
    email: EmailStr


class ResetPasswordRequest(StrictModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=6, max_length=128)


class SamplePageInput(StrictModel):
    heading: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=1, max_length=4000)


class BookCreateRequest(StrictModel):
    title: str = Field(min_length=1, max_length=200)
    author: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=80)
    shelf: str = Field(default="new", pattern=r"^(trending|bestsellers|new|awards)$")
    language: str = Field(default="English", min_length=1, max_length=80)
    format: str = Field(default="ePub / PDF", min_length=1, max_length=40)
    pages: int = Field(ge=1, le=10000)
    mrp: int = Field(ge=0, le=1_000_000)
    price: int = Field(ge=0, le=1_000_000)
    description: str = Field(min_length=1, max_length=4000)
    cover_url: str = Field(default="assets/covers/b01.jpg", max_length=500)
    owns_rights: bool
    sample_pages: list[SamplePageInput] = Field(min_length=1, max_length=5)

    @model_validator(mode="after")
    def check_price_and_rights(self) -> BookCreateRequest:
        if not self.owns_rights:
            raise ValueError("Confirm you own this book or have written permission to sell it.")
        if self.price > self.mrp:
            raise ValueError("Selling price cannot be higher than MRP.")
        return self


class BookUpdateRequest(StrictModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    author: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    shelf: str | None = Field(default=None, pattern=r"^(trending|bestsellers|new|awards)$")
    language: str | None = Field(default=None, min_length=1, max_length=80)
    format: str | None = Field(default=None, min_length=1, max_length=40)
    pages: int | None = Field(default=None, ge=1, le=10000)
    mrp: int | None = Field(default=None, ge=0, le=1_000_000)
    price: int | None = Field(default=None, ge=0, le=1_000_000)
    description: str | None = Field(default=None, min_length=1, max_length=4000)
    cover_url: str | None = Field(default=None, max_length=500)


class BookVisibilityRequest(StrictModel):
    is_hidden: bool


class DemoCheckoutRequest(StrictModel):
    book_ids: list[str] = Field(min_length=1, max_length=25)
    buyer_name: str = Field(min_length=1, max_length=120)
    buyer_email: EmailStr
    buyer_address: str = Field(min_length=2, max_length=400)


class RazorpayCreateOrderRequest(StrictModel):
    book_ids: list[str] = Field(min_length=1, max_length=25)
    buyer_address: str = Field(min_length=2, max_length=400)


class RazorpayVerifyRequest(StrictModel):
    razorpay_order_id: str = Field(min_length=3, max_length=100)
    razorpay_payment_id: str = Field(default="", max_length=100)
    razorpay_signature: str = Field(default="", max_length=200)


class RazorpayFailRequest(StrictModel):
    razorpay_order_id: str = Field(min_length=3, max_length=100)
    reason: str = Field(default="", max_length=300)


class ReviewRequest(StrictModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=1, max_length=1000)


class ReviewReportRequest(StrictModel):
    reason: str = Field(min_length=3, max_length=400)


class FeedbackRequest(StrictModel):
    message: str = Field(min_length=3, max_length=1500)


class ReviewModerationRequest(StrictModel):
    is_hidden: bool

