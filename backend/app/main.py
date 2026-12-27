"""Medhira E-Book Store — FastAPI Backend (Issue #42 Phase 1).

Fixes all live-site audit issues permanently at the server layer:
- Passwords hashed with Argon2id; opaque HttpOnly session cookies (SHA-256 digested in DB).
- Forgot-password OTP hashed in DB, emailed only, never returned in API responses (Issue #39).
- All 15 sample books assigned real seller_id="AKASH-001"; null IDs excluded from seller counts (Issue #40).
- Deleting/resetting a book soft-deletes inside a DB transaction so existing buyers ALWAYS keep it (Issue #41).
- Hidden or already-owned books cannot be purchased; 20%/80% commission computed server-side from DB prices.
"""
from __future__ import annotations

import json
import logging
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

logger = logging.getLogger("medhira.api")

from app.config import (
    OTP_MAX_ATTEMPTS,
    OTP_TTL_MINUTES,
    OWNER_SELLER_ID,
    SESSION_COOKIE_NAME,
    Settings,
    load_settings,
)
from app.database import Base, create_app_engine, ensure_schema_migrations, make_session_factory
from app.email_service import is_email_configured, send_password_reset_otp
from app.models import (
    Book,
    LibraryEntry,
    Order,
    OrderItem,
    PasswordReset,
    Review,
    SellerFeedback,
    SessionToken,
    User,
    utcnow,
)
from app.razorpay_service import (
    RazorpayError,
    create_razorpay_order,
    fetch_razorpay_payment,
    fetch_razorpay_payment_transfers,
    is_razorpay_configured,
    is_razorpay_test_key,
    refund_razorpay_payment,
    verify_razorpay_signature,
)
from app.schemas import (
    BookCreateRequest,
    BookUpdateRequest,
    BookVisibilityRequest,
    ChangePasswordRequest,
    DemoCheckoutRequest,
    FeedbackRequest,
    ForgotPasswordRequest,
    OwnerSetupRequest,
    RazorpayCreateOrderRequest,
    RazorpayFailRequest,
    RazorpayVerifyRequest,
    ResetPasswordRequest,
    ReviewModerationRequest,
    ReviewReportRequest,
    ReviewRequest,
    SellerPayoutAccountRequest,
    SellerSignupRequest,
    SigninRequest,
    SignupRequest,
)
from app.security import (
    clear_session_cookie,
    compute_commission_split,
    compute_razorpay_split,
    ensure_utc,
    generate_otp,
    generate_session_token,
    hash_password,
    session_expiry,
    set_session_cookie,
    sha256_digest,
    verify_password,
)
from app.seed import seed_sample_books

NEUTRAL_RESET_MSG = (
    "If an account exists for this email, a 6-digit OTP has been sent by email. "
    "For security, Medhira never shows an OTP or reset link on screen."
)
MAX_COVER_BYTES = 2 * 1024 * 1024
MAX_PDF_BYTES = 10 * 1024 * 1024


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "seller_id": user.seller_id,
        "razorpay_account_id": user.razorpay_account_id,
        "city": user.city,
        "mobile": user.mobile,
    }


def _serialize_book(book: Book, *, include_owner_fields: bool = False) -> dict:
    discount = round(((book.mrp - book.price) / book.mrp) * 100) if book.mrp > 0 else 0
    # Buyers only see seller_id on b01 (display_is_new=True), preserving the display rule.
    public_seller_id = book.seller_id if (include_owner_fields or book.display_is_new) else None
    out = {
        "id": book.id,
        "title": book.title,
        "author": book.author,
        "category": book.category,
        "shelf": book.shelf,
        "language": book.language,
        "format": book.format,
        "pages": book.pages,
        "mrp": book.mrp,
        "price": book.price,
        "discount_percent": discount,
        "description": book.description,
        "cover": book.cover_url,
        "cover_image_url": f"/api/uploads/{book.id}/cover" if book.cover_file else None,
        "has_uploaded_cover": bool(book.cover_file),
        "has_uploaded_pdf": bool(book.pdf_file),
        "sample_pages": json.loads(book.sample_pages_json or "[]"),
        "is_sample": book.is_sample,
        "is_hidden": book.is_hidden,
        "is_deleted": book.is_deleted,
        "seller": {
            "name": book.display_seller_name,
            "seller_id": public_seller_id,
            "city": book.display_city,
            "is_new": book.display_is_new,
            "badge": book.display_badge,
            "rating": book.display_rating,
            "rating_count": book.display_rating_count,
        },
    }
    return out


def _generate_unique_seller_id(db: Session, name: str) -> str:
    first_word = (name.strip().split() or ["SELLER"])[0]
    prefix = re.sub(r"[^A-Za-z]", "", first_word).upper()[:8] or "SELLER"
    existing = {
        sid.upper()
        for (sid,) in db.execute(select(User.seller_id).where(User.seller_id.is_not(None))).all()
        if sid
    }
    existing.add(OWNER_SELLER_ID)
    for num in range(1, 10000):
        candidate = f"{prefix}-{num:03d}"
        if candidate not in existing:
            return candidate
    return f"{prefix}-{secrets.randbelow(90000) + 10000}"


def create_app(
    *,
    engine=None,
    session_factory: sessionmaker | None = None,
    settings: Settings | None = None,
    enable_test_outbox: bool = False,
) -> FastAPI:
    cfg = settings or load_settings()
    cfg.upload_dir.mkdir(parents=True, exist_ok=True)
    db_engine = engine or create_app_engine(cfg.database_url)
    Base.metadata.create_all(bind=db_engine)
    ensure_schema_migrations(db_engine)
    SessionLocal = session_factory or make_session_factory(db_engine)

    with SessionLocal() as init_db:
        seed_sample_books(init_db)

    app = FastAPI(title="Medhira E-Book Store API", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    def get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    def create_session(db: Session, user: User, response: Response) -> None:
        raw_token = generate_session_token()
        db.add(
            SessionToken(
                user_id=user.id,
                token_digest=sha256_digest(raw_token),
                expires_at=session_expiry(),
            )
        )
        db.commit()
        set_session_cookie(response, raw_token, cfg.cookie_secure)

    def get_optional_user(request: Request, db: Session = Depends(get_db)) -> User | None:
        raw = request.cookies.get(SESSION_COOKIE_NAME)
        if not raw:
            return None
        digest = sha256_digest(raw)
        rec = db.scalar(
            select(SessionToken).where(
                SessionToken.token_digest == digest,
                SessionToken.revoked_at.is_(None),
            )
        )
        if not rec or ensure_utc(rec.expires_at) < utcnow():
            return None
        return db.get(User, rec.user_id)

    def require_user(user: User | None = Depends(get_optional_user)) -> User:
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Please sign in first.")
        return user

    def require_seller(user: User = Depends(require_user)) -> User:
        if user.role not in ("seller", "owner") or not user.seller_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Seller account required.")
        return user

    def require_owner(user: User = Depends(require_user)) -> User:
        if user.role != "owner" or user.seller_id != OWNER_SELLER_ID:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owner AKASH-001 access required.")
        return user

    # ---------- Simple in-memory rate limiting (per app instance) ----------
    # Stops password/OTP guessing loops. Each attempt records a timestamp;
    # old entries fall out of the window. Tests get a fresh limiter per app.

    _rate_limit_store: dict[str, list[float]] = {}

    def _check_rate_limit(key: str, max_attempts: int, window_seconds: int) -> None:
        now = time.monotonic()
        attempts = _rate_limit_store.setdefault(key, [])
        attempts[:] = [t for t in attempts if now - t < window_seconds]
        if len(attempts) >= max_attempts:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many attempts. Please try again later.",
            )
        attempts.append(now)

    def _client_ip(request: Request) -> str:
        return request.client.host if request.client else "unknown"

    def _revoke_user_sessions(db: Session, user: User, *, except_token_digest: str | None = None) -> None:
        active = db.scalars(
            select(SessionToken).where(
                SessionToken.user_id == user.id, SessionToken.revoked_at.is_(None)
            )
        ).all()
        now = utcnow()
        for s in active:
            if except_token_digest and s.token_digest == except_token_digest:
                continue
            s.revoked_at = now

    def _safe_book_upload_path(filename: str) -> Path:
        base = cfg.upload_dir.resolve()
        candidate = (base / Path(filename).name).resolve()
        if candidate.parent != base:
            raise HTTPException(status_code=400, detail="Invalid file path.")
        return candidate

    def _unlink_if_unused(db: Session, book: Book) -> None:
        has_owners = db.scalar(select(func.count(LibraryEntry.id)).where(LibraryEntry.book_id == book.id)) or 0
        if has_owners > 0:
            return
        for fname in (book.cover_file, book.pdf_file):
            if fname:
                p = _safe_book_upload_path(fname)
                if p.exists():
                    p.unlink(missing_ok=True)
        book.cover_file = None
        book.pdf_file = None

    # ---------- Health & Payment Status Stub ----------

    @app.get("/api/health")
    def health():
        return {"status": "ok", "service": "medhira-api", "email_configured": is_email_configured(cfg)}

    @app.get("/api/payments/razorpay/status")
    def razorpay_status():
        configured = is_razorpay_configured(cfg) and is_razorpay_test_key(cfg.razorpay_key_id)
        if not is_razorpay_configured(cfg):
            msg = "Razorpay test-mode payment is not configured on this server yet."
        elif not is_razorpay_test_key(cfg.razorpay_key_id):
            msg = "Razorpay test-mode payment is disabled because a non-test key was detected."
        else:
            msg = "Razorpay test mode is ready (no real money is charged). UPI is shown first."
        return {
            "configured": configured,
            "mode": "test",
            "message": msg,
        }

    # ---------- Owner One-Time Setup ----------

    @app.get("/api/owner/setup-status")
    def owner_setup_status(db: Session = Depends(get_db)):
        existing_owner = db.scalar(select(User.id).where(User.seller_id == OWNER_SELLER_ID))
        is_prod = cfg.app_env == "production"
        has_strong_key = len(cfg.owner_setup_key) >= 16
        setup_allowed = existing_owner is None and (has_strong_key if is_prod else True)
        return {
            "configured": existing_owner is not None,
            "requires_setup_key": is_prod or bool(cfg.owner_setup_key),
            "setup_allowed": setup_allowed,
        }

    @app.post("/api/owner/setup", status_code=201)
    def owner_setup(payload: OwnerSetupRequest, response: Response, db: Session = Depends(get_db)):
        existing_owner = db.scalar(select(User).where(User.seller_id == OWNER_SELLER_ID))
        if existing_owner:
            raise HTTPException(status_code=409, detail="Owner account AKASH-001 is already set up.")
        if cfg.app_env == "production" and len(cfg.owner_setup_key) < 16:
            raise HTTPException(
                status_code=503,
                detail="Owner setup is disabled until OWNER_SETUP_KEY (16+ characters) is set in the hosting environment.",
            )
        if cfg.owner_setup_key and not secrets.compare_digest(payload.setup_key, cfg.owner_setup_key):
            raise HTTPException(status_code=403, detail="Invalid owner setup key.")
        email_taken = db.scalar(select(User).where(User.email == payload.email.lower()))
        if email_taken:
            raise HTTPException(status_code=409, detail="That email is already registered.")
        owner = User(
            name="Akash Prabhu",
            email=payload.email.lower(),
            password_hash=hash_password(payload.password),
            role="owner",
            seller_id=OWNER_SELLER_ID,
            city="Chennai, Tamil Nadu",
        )
        db.add(owner)
        db.commit()
        db.refresh(owner)
        create_session(db, owner, response)
        return {"user": _serialize_user(owner)}

    # ---------- Auth ----------

    @app.post("/api/auth/signup", status_code=201)
    def signup(payload: SignupRequest, response: Response, db: Session = Depends(get_db)):
        email = payload.email.lower()
        if db.scalar(select(User).where(User.email == email)):
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        user = User(name=payload.name, email=email, password_hash=hash_password(payload.password), role="buyer")
        db.add(user)
        db.commit()
        db.refresh(user)
        create_session(db, user, response)
        return {"user": _serialize_user(user)}

    @app.post("/api/auth/seller-signup", status_code=201)
    def seller_signup(payload: SellerSignupRequest, response: Response, db: Session = Depends(get_db)):
        email = payload.email.lower()
        if db.scalar(select(User).where(User.email == email)):
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        seller_id = _generate_unique_seller_id(db, payload.name)
        user = User(
            name=payload.name,
            email=email,
            password_hash=hash_password(payload.password),
            role="seller",
            seller_id=seller_id,
            city=payload.city,
            mobile=payload.mobile,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        create_session(db, user, response)
        return {"user": _serialize_user(user)}

    @app.post("/api/auth/signin")
    def signin(payload: SigninRequest, request: Request, response: Response, db: Session = Depends(get_db)):
        # 10 attempts per IP per 15 minutes — stops sustained password guessing.
        _check_rate_limit(f"signin:{_client_ip(request)}", 10, 900)
        ident = payload.identifier.strip()
        user = db.scalar(
            select(User).where(
                or_(User.email == ident.lower(), User.seller_id == ident.upper())
            )
        )
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Incorrect email/Seller ID or password.")
        create_session(db, user, response)
        return {"user": _serialize_user(user)}

    @app.post("/api/auth/signout")
    def signout(request: Request, response: Response, db: Session = Depends(get_db)):
        raw = request.cookies.get(SESSION_COOKIE_NAME)
        if raw:
            rec = db.scalar(select(SessionToken).where(SessionToken.token_digest == sha256_digest(raw)))
            if rec and rec.revoked_at is None:
                rec.revoked_at = utcnow()
                db.commit()
        clear_session_cookie(response)
        return {"ok": True}

    @app.get("/api/auth/me")
    def me(user: User | None = Depends(get_optional_user)):
        return {"user": _serialize_user(user) if user else None}

    @app.post("/api/auth/change-password")
    def change_password(
        payload: ChangePasswordRequest,
        request: Request,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        if not verify_password(payload.current_password, user.password_hash):
            raise HTTPException(status_code=400, detail="Current password is incorrect.")
        user.password_hash = hash_password(payload.new_password)
        # Revoke every other session (e.g. on a stolen device) but keep this one
        # so the user is not signed out right after changing their own password.
        raw = request.cookies.get(SESSION_COOKIE_NAME)
        current_digest = sha256_digest(raw) if raw else None
        _revoke_user_sessions(db, user, except_token_digest=current_digest)
        db.commit()
        return {"ok": True, "message": "Password updated."}

    @app.post("/api/auth/forgot-password")
    def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
        email = payload.email.lower()
        # 5 OTP requests per email per hour, 10 per IP per hour — stops the
        # request-new-OTP loop from resetting the 5-guess limit forever.
        _check_rate_limit(f"forgot-email:{email}", 5, 3600)
        _check_rate_limit(f"forgot-ip:{_client_ip(request)}", 10, 3600)
        user = db.scalar(select(User).where(User.email == email))
        if user:
            # Invalidate prior active OTPs for this email
            old_rows = db.scalars(
                select(PasswordReset).where(PasswordReset.email == email, PasswordReset.used_at.is_(None))
            ).all()
            now = utcnow()
            for r in old_rows:
                r.used_at = now
            otp = generate_otp()
            db.add(
                PasswordReset(
                    user_id=user.id,
                    email=email,
                    otp_digest=sha256_digest(otp),
                    expires_at=now + timedelta(minutes=OTP_TTL_MINUTES),
                )
            )
            db.commit()
            sent = send_password_reset_otp(
                to_email=email,
                otp=otp,
                settings=cfg,
                enable_test_outbox=enable_test_outbox,
            )
            if not sent:
                # Do NOT claim success when the email never left the server
                # (Issue #61: Resend 403 on an unverified domain). The OTP
                # stays valid in the DB, so the user can simply ask again
                # once email is fixed — but tell them it failed right now.
                logger.warning("password_reset_email_failed email=%s", email)
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="We could not send the reset email right now. Please try again later.",
                )
        # Always return the exact same neutral message — NEVER return OTP or token (Issue #39)
        return {"ok": True, "message": NEUTRAL_RESET_MSG}

    @app.post("/api/auth/reset-password")
    def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
        email = payload.email.lower()
        rec = db.scalar(
            select(PasswordReset)
            .where(PasswordReset.email == email, PasswordReset.used_at.is_(None))
            .order_by(PasswordReset.id.desc())
        )
        now = utcnow()
        if not rec:
            raise HTTPException(status_code=400, detail="Invalid or expired OTP.")
        if ensure_utc(rec.expires_at) < now or rec.attempts >= OTP_MAX_ATTEMPTS:
            rec.used_at = now
            db.commit()
            raise HTTPException(status_code=400, detail="This OTP has expired or reached max attempts.")
        if not secrets.compare_digest(sha256_digest(payload.otp), rec.otp_digest):
            rec.attempts += 1
            if rec.attempts >= OTP_MAX_ATTEMPTS:
                rec.used_at = now
            db.commit()
            raise HTTPException(status_code=400, detail="Incorrect OTP code.")
        user = db.get(User, rec.user_id)
        if not user:
            raise HTTPException(status_code=400, detail="Invalid reset request.")
        user.password_hash = hash_password(payload.new_password)
        rec.used_at = now
        # Revoke all active sessions so any stolen session stops working
        active_sessions = db.scalars(
            select(SessionToken).where(SessionToken.user_id == user.id, SessionToken.revoked_at.is_(None))
        ).all()
        for s in active_sessions:
            s.revoked_at = now
        db.commit()
        return {"ok": True, "message": "Password reset. Please sign in with your new password."}

    # ---------- Public Catalog & Seller Book Management ----------

    @app.get("/api/books")
    def list_public_books(
        q: str = Query(default="", max_length=120),
        category: str = Query(default="", max_length=80),
        shelf: str = Query(default="", max_length=40),
        db: Session = Depends(get_db),
    ):
        stmt = select(Book).where(Book.is_deleted.is_(False), Book.is_hidden.is_(False))
        if category:
            stmt = stmt.where(Book.category == category)
        if shelf:
            stmt = stmt.where(Book.shelf == shelf)
        rows = db.scalars(stmt.order_by(Book.created_at.asc(), Book.id.asc())).all()
        term = q.strip().lower()
        if term:
            rows = [
                b
                for b in rows
                if term in b.title.lower()
                or term in b.author.lower()
                or term in b.display_seller_name.lower()
                or term in b.display_city.lower()
                or term in b.category.lower()
            ]
        return {"books": [_serialize_book(b) for b in rows]}

    @app.get("/api/books/{book_id}")
    def get_public_book(book_id: str, db: Session = Depends(get_db)):
        book = db.get(Book, book_id)
        if not book or book.is_deleted or book.is_hidden:
            raise HTTPException(status_code=404, detail="Book not found.")
        return {"book": _serialize_book(book)}

    @app.get("/api/seller/books")
    def list_seller_books(seller: User = Depends(require_seller), db: Session = Depends(get_db)):
        rows = db.scalars(
            select(Book)
            .where(Book.seller_id == seller.seller_id, Book.is_deleted.is_(False))
            .order_by(Book.created_at.asc(), Book.id.asc())
        ).all()
        return {"books": [_serialize_book(b, include_owner_fields=True) for b in rows]}

    @app.post("/api/books", status_code=201)
    def create_book(
        payload: BookCreateRequest,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        book_id = f"custom-{secrets.token_hex(6)}"
        book = Book(
            id=book_id,
            seller_id=seller.seller_id,
            display_seller_name=seller.name,
            display_city=seller.city or "India",
            display_is_new=True,
            display_badge="New seller",
            title=payload.title,
            author=payload.author,
            category=payload.category,
            shelf=payload.shelf,
            language=payload.language,
            format=payload.format,
            pages=payload.pages,
            mrp=payload.mrp,
            price=payload.price,
            description=payload.description,
            cover_url=payload.cover_url,
            sample_pages_json=json.dumps([p.model_dump() for p in payload.sample_pages], ensure_ascii=False),
            is_sample=False,
        )
        db.add(book)
        db.commit()
        db.refresh(book)
        return {"book": _serialize_book(book, include_owner_fields=True)}

    @app.patch("/api/books/{book_id}")
    def update_book(
        book_id: str,
        payload: BookUpdateRequest,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        if book.seller_id != seller.seller_id:
            raise HTTPException(status_code=403, detail="You can only edit your own books.")
        updates = payload.model_dump(exclude_unset=True)
        next_mrp = updates.get("mrp", book.mrp)
        next_price = updates.get("price", book.price)
        if next_price > next_mrp:
            raise HTTPException(status_code=422, detail="Selling price cannot be higher than MRP.")
        for field, val in updates.items():
            setattr(book, field, val)
        db.commit()
        db.refresh(book)
        return {"book": _serialize_book(book, include_owner_fields=True)}

    @app.patch("/api/books/{book_id}/visibility")
    def set_book_visibility(
        book_id: str,
        payload: BookVisibilityRequest,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        if book.seller_id != seller.seller_id:
            raise HTTPException(status_code=403, detail="You can only hide or show your own books.")
        book.is_hidden = payload.is_hidden
        db.commit()
        db.refresh(book)
        return {"book": _serialize_book(book, include_owner_fields=True)}

    @app.delete("/api/books/{book_id}")
    def delete_book(
        book_id: str,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        if book.seller_id != seller.seller_id:
            raise HTTPException(status_code=403, detail="You can only delete your own books.")
        # Issue #30 / #41: soft-delete atomically keeps the full row & files for existing buyers!
        book.is_deleted = True
        book.is_hidden = True
        _unlink_if_unused(db, book)
        db.commit()
        return {"ok": True}

    # ---------- Validated Uploads (Cover & Protected Full PDF) ----------

    async def _read_upload_capped(file: UploadFile, max_bytes: int, err_detail: str) -> bytes:
        """Read an upload in chunks, rejecting it before it can eat memory."""
        chunks: list[bytes] = []
        total = 0
        while True:
            chunk = await file.read(64 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > max_bytes:
                raise HTTPException(status_code=413, detail=err_detail)
            chunks.append(chunk)
        return b"".join(chunks)

    def _cover_ext_from_magic(data: bytes) -> str | None:
        """Detect a cover image from its real file header, never the client-sent type."""
        if data.startswith(b"\xff\xd8\xff"):
            return ".jpg"
        if data.startswith(b"\x89PNG\r\n\x1a\n"):
            return ".png"
        if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
            return ".webp"
        return None

    def _replace_upload_file(book: Book, field: str, new_fname: str) -> None:
        """Point a book at its new upload and delete the replaced file."""
        old_fname = getattr(book, field)
        setattr(book, field, new_fname)
        if old_fname and old_fname != new_fname:
            old_path = _safe_book_upload_path(old_fname)
            if old_path.exists():
                old_path.unlink(missing_ok=True)

    @app.post("/api/uploads/{book_id}/pdf")
    async def upload_pdf(
        book_id: str,
        file: UploadFile = File(...),
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        if book.seller_id != seller.seller_id:
            raise HTTPException(status_code=403, detail="You can only upload files for your own books.")
        data = await _read_upload_capped(file, MAX_PDF_BYTES, "PDF file must be 10 MB or smaller.")
        if not data.startswith(b"%PDF-"):
            raise HTTPException(status_code=400, detail="Only valid PDF files are allowed.")
        fname = f"{book.id}-{secrets.token_hex(4)}.pdf"
        path = _safe_book_upload_path(fname)
        path.write_bytes(data)
        _replace_upload_file(book, "pdf_file", fname)
        db.commit()
        return {"ok": True, "size": len(data)}

    @app.get("/api/uploads/{book_id}/pdf")
    def download_pdf(
        book_id: str,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or not book.pdf_file:
            raise HTTPException(status_code=404, detail="PDF not available for this book.")
        is_seller_or_owner = user.seller_id and (
            user.seller_id == book.seller_id or user.seller_id == OWNER_SELLER_ID
        )
        owns_book = (
            db.scalar(
                select(LibraryEntry).where(
                    LibraryEntry.user_id == user.id, LibraryEntry.book_id == book_id
                )
            )
            is not None
        )
        if not is_seller_or_owner and not owns_book:
            raise HTTPException(status_code=403, detail="Buy this book to access the full PDF.")
        path = _safe_book_upload_path(book.pdf_file)
        if not path.exists():
            raise HTTPException(status_code=404, detail="Uploaded PDF file not found.")
        return FileResponse(path, media_type="application/pdf", filename=f"{book.id}.pdf")

    @app.post("/api/uploads/{book_id}/cover")
    async def upload_cover(
        book_id: str,
        file: UploadFile = File(...),
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        if book.seller_id != seller.seller_id:
            raise HTTPException(status_code=403, detail="You can only upload covers for your own books.")
        data = await _read_upload_capped(file, MAX_COVER_BYTES, "Cover image must be 2 MB or smaller.")
        ext = _cover_ext_from_magic(data)
        if not ext:
            raise HTTPException(status_code=400, detail="Only JPG, PNG, or WebP cover images are allowed.")
        fname = f"cover-{book.id}-{secrets.token_hex(4)}{ext}"
        _safe_book_upload_path(fname).write_bytes(data)
        _replace_upload_file(book, "cover_file", fname)
        db.commit()
        return {"ok": True, "size": len(data), "cover_url": f"/api/uploads/{book.id}/cover"}

    @app.get("/api/uploads/{book_id}/cover")
    def download_cover(
        book_id: str,
        user: User | None = Depends(get_optional_user),
        db: Session = Depends(get_db),
    ):
        book = db.get(Book, book_id)
        if not book or not book.cover_file:
            raise HTTPException(status_code=404, detail="Cover image not found.")
        if book.is_hidden or book.is_deleted:
            allowed = False
            if user:
                if user.seller_id in (book.seller_id, OWNER_SELLER_ID):
                    allowed = True
                elif db.scalar(select(LibraryEntry.id).where(LibraryEntry.user_id == user.id, LibraryEntry.book_id == book_id)):
                    allowed = True
            if not allowed:
                raise HTTPException(status_code=404, detail="Cover image not found.")
        path = _safe_book_upload_path(book.cover_file)
        if not path.exists():
            raise HTTPException(status_code=404, detail="Cover file missing.")
        return FileResponse(path)

    # ---------- Demo Checkout & My Library ----------

    @app.post("/api/checkout/demo", status_code=201)
    def demo_checkout(
        payload: DemoCheckoutRequest,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        unique_ids = list(dict.fromkeys(payload.book_ids))
        books: list[Book] = []
        for bid in unique_ids:
            book = db.get(Book, bid)
            if not book or book.is_deleted or book.is_hidden:
                raise HTTPException(status_code=400, detail=f"Book '{bid}' is not available for purchase.")
            already = db.scalar(
                select(LibraryEntry).where(LibraryEntry.user_id == user.id, LibraryEntry.book_id == bid)
            )
            if already:
                raise HTTPException(status_code=409, detail=f"You already own '{book.title}'.")
            books.append(book)

        total = sum(b.price for b in books)
        order = Order(
            order_code=f"SAMPLE-{secrets.token_hex(4).upper()}",
            buyer_id=user.id,
            # The signed-in account is the buyer — never trust client-sent identity.
            buyer_name=user.name,
            buyer_email=user.email,
            buyer_address=payload.buyer_address,
            status="sample_paid",
            total_amount=total,
            payment_provider="demo",
        )
        db.add(order)
        db.flush()

        item_out = []
        for b in books:
            commission, seller_share = compute_commission_split(b.price)
            db.add(
                OrderItem(
                    order_id=order.id,
                    book_id=b.id,
                    seller_id=b.seller_id,
                    title_snapshot=b.title,
                    price_snapshot=b.price,
                    commission_20=commission,
                    seller_share_80=seller_share,
                )
            )
            db.add(LibraryEntry(user_id=user.id, book_id=b.id, order_id=order.id))
            item_out.append(
                {
                    "book_id": b.id,
                    "title": b.title,
                    "price": b.price,
                    "commission_20": commission,
                    "seller_share_80": seller_share,
                }
            )
        try:
            db.commit()
        except IntegrityError:
            # Two simultaneous checkouts for the same book can both pass the
            # already-owned check above; the unique library constraint stops
            # the second one. Roll the whole order back and report it cleanly.
            db.rollback()
            raise HTTPException(
                status_code=409, detail="You already own one of these books."
            )
        return {
            "order": {
                "order_code": order.order_code,
                "status": order.status,
                "payment_provider": order.payment_provider,
                "total_amount": order.total_amount,
                "gateway_fee_total": 0,
                "items": [
                    {**it, "gateway_fee": 0}
                    for it in item_out
                ],
            }
        }

    # ---------- Razorpay TEST-Mode Checkout (Issue #64 / Issue #34) ----------

    def _validate_purchasable_books(db: Session, user: User, book_ids: list[str]) -> list[Book]:
        unique_ids = list(dict.fromkeys(book_ids))
        books: list[Book] = []
        for bid in unique_ids:
            book = db.get(Book, bid)
            if not book or book.is_deleted or book.is_hidden:
                raise HTTPException(status_code=400, detail=f"Book '{bid}' is not available for purchase.")
            already = db.scalar(
                select(LibraryEntry).where(LibraryEntry.user_id == user.id, LibraryEntry.book_id == bid)
            )
            if already:
                raise HTTPException(status_code=409, detail=f"You already own '{book.title}'.")
            books.append(book)
        return books

    def _serialize_order_items(items: list[OrderItem]) -> list[dict]:
        return [
            {
                "book_id": it.book_id,
                "title": it.title_snapshot,
                "price": it.price_snapshot,
                "gateway_fee": it.gateway_fee,
                "commission_20": it.commission_20,
                "seller_share_80": it.seller_share_80,
                "transfer_account_id": it.transfer_account_id,
                "transfer_id": it.transfer_id,
                "transfer_status": it.transfer_status,
            }
            for it in items
        ]

    def _sync_order_route_transfers(
        db: Session,
        items: list[OrderItem],
        rzp_payment_id: str,
    ) -> None:
        """Pull live Razorpay Route transfer IDs & statuses for a paid order."""
        if not rzp_payment_id or not any(it.transfer_account_id for it in items):
            return
        try:
            transfers = fetch_razorpay_payment_transfers(cfg, payment_id=rzp_payment_id)
        except RazorpayError:
            # Keep existing status (e.g. 'pending') so owner can retry refresh later.
            return
        by_account: dict[str, dict] = {}
        for tr in transfers:
            if not isinstance(tr, dict):
                continue
            acct = str(tr.get("recipient") or tr.get("account") or "").strip()
            if acct:
                by_account[acct] = tr
        changed = False
        for it in items:
            if not it.transfer_account_id:
                continue
            tr = by_account.get(it.transfer_account_id)
            if not tr:
                continue
            tr_id = str(tr.get("id") or "").strip() or None
            tr_status = str(tr.get("status") or "").strip().lower() or None
            if tr_id and it.transfer_id != tr_id:
                it.transfer_id = tr_id
                changed = True
            if tr_status and it.transfer_status != tr_status:
                it.transfer_status = tr_status
                changed = True
        if changed:
            db.commit()

    def _attempt_duplicate_payment_refund(
        *,
        db: Session,
        order: Order,
        rzp_order_id: str,
        rzp_payment_id: str,
        reason: str,
    ) -> tuple[str, Order | None]:
        """Atomically claim a duplicate-payment refund before calling Razorpay.

        Protects both SQLite (no FOR UPDATE row locking) and Postgres so two
        concurrent verifies for a pre-owned book can NEVER trigger two refunds
        or refund an order that just flipped to 'paid'.
        """
        order_id = order.id
        order_code = order.order_code
        amount_paise = order.total_amount * 100
        expected_ref = f"{rzp_order_id}|{rzp_payment_id}"
        claim_ref = f"{expected_ref}|refund_in_progress"

        # End any stale read snapshot before attempting the atomic conditional UPDATE.
        db.rollback()
        claim = db.execute(
            update(Order)
            .where(
                Order.id == order_id,
                Order.status != "paid",
                or_(
                    Order.payment_ref.is_(None),
                    and_(
                        ~Order.payment_ref.contains("|refunded:", autoescape=True),
                        ~Order.payment_ref.contains("|refund_in_progress", autoescape=True),
                    ),
                ),
            )
            .values(status="failed", payment_ref=claim_ref)
        )
        db.commit()

        if claim.rowcount == 0:
            fresh = db.scalar(
                select(Order)
                .where(Order.id == order_id)
                .execution_options(populate_existing=True)
            )
            if fresh and fresh.status == "paid":
                if fresh.payment_ref == expected_ref:
                    return "already_paid", fresh
                return "message", "This order was already paid with another payment ID."
            fresh_ref = (fresh.payment_ref or "") if fresh else ""
            if "|refunded:" in fresh_ref:
                return (
                    "message",
                    "This payment was already refunded because you already owned one of the books.",
                )
            if "|refund_in_progress" in fresh_ref:
                return (
                    "message",
                    f"{reason} A test-mode refund is already being processed for payment {rzp_payment_id}.",
                )
            return "message", f"{reason} No additional refund was sent for payment {rzp_payment_id}."

        try:
            refund = refund_razorpay_payment(
                cfg,
                payment_id=rzp_payment_id,
                amount_paise=amount_paise,
                notes={"medhira_order_code": order_code, "reason": reason[:120]},
            )
            refund_id = str(refund.get("id") or "initiated")
            final_ref = f"{expected_ref}|refunded:{refund_id}"
            db.execute(
                update(Order)
                .where(Order.id == order_id)
                .values(status="failed", payment_ref=final_ref)
            )
            db.commit()
            return (
                "message",
                f"{reason} A test-mode refund ({refund_id}) has been initiated "
                f"for payment {rzp_payment_id}.",
            )
        except RazorpayError:
            logger.error("razorpay_duplicate_refund_pending order=%s payment=%s", order_code, rzp_payment_id)
            db.execute(
                update(Order)
                .where(Order.id == order_id)
                .values(status="failed", payment_ref=f"{expected_ref}|refund_pending")
            )
            db.commit()
            return (
                "message",
                f"{reason} Please contact Medhira support with payment ID "
                f"{rzp_payment_id} for a refund.",
            )

    @app.post("/api/checkout/razorpay/create-order", status_code=201)
    def razorpay_create_order(
        payload: RazorpayCreateOrderRequest,
        request: Request,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        ip = _client_ip(request)
        _check_rate_limit(f"rzp_create:user:{user.id}", 10, 15 * 60)
        _check_rate_limit(f"rzp_create:ip:{ip}", 20, 15 * 60)

        if not is_razorpay_configured(cfg):
            raise HTTPException(
                status_code=503,
                detail="Razorpay test-mode payment is not configured on this server yet.",
            )
        if not is_razorpay_test_key(cfg.razorpay_key_id):
            raise HTTPException(
                status_code=503,
                detail="Only Razorpay test-mode keys are allowed right now.",
            )

        books = _validate_purchasable_books(db, user, payload.book_ids)
        total_rupees = sum(b.price for b in books)
        amount_paise = total_rupees * 100
        if amount_paise < 100:
            raise HTTPException(
                status_code=400,
                detail="Razorpay requires a minimum order amount of ₹1.",
            )

        order = Order(
            order_code=f"MED-{secrets.token_hex(4).upper()}",
            buyer_id=user.id,
            buyer_name=user.name,
            buyer_email=user.email,
            buyer_address=payload.buyer_address,
            status="pending",
            total_amount=total_rupees,
            payment_provider="razorpay",
        )
        db.add(order)
        db.flush()

        transfers_by_account: dict[str, dict] = {}
        for b in books:
            # Owner decision (27 Dec 2026): Razorpay ~2% fee off FIRST, then 20%/80% split.
            gateway_fee, commission, seller_share = compute_razorpay_split(b.price)
            seller_user = db.scalar(select(User).where(User.seller_id == b.seller_id))
            linked_account_id = (
                seller_user.razorpay_account_id
                if (seller_user and seller_user.razorpay_account_id)
                else None
            )
            if linked_account_id and seller_share >= 1:
                tr_status = "pending"
                entry = transfers_by_account.setdefault(
                    linked_account_id,
                    {
                        "account": linked_account_id,
                        "amount": 0,
                        "currency": "INR",
                        "notes": {
                            "medhira_order_code": order.order_code,
                            "seller_id": b.seller_id,
                        },
                        "on_hold": 0,
                    },
                )
                entry["amount"] += int(seller_share * 100)
            else:
                tr_status = "unlinked"

            db.add(
                OrderItem(
                    order_id=order.id,
                    book_id=b.id,
                    seller_id=b.seller_id,
                    title_snapshot=b.title,
                    price_snapshot=b.price,
                    gateway_fee=gateway_fee,
                    commission_20=commission,
                    seller_share_80=seller_share,
                    transfer_account_id=linked_account_id,
                    transfer_status=tr_status,
                )
            )

        route_transfers = list(transfers_by_account.values()) or None
        try:
            rzp_order = create_razorpay_order(
                cfg,
                amount_paise=amount_paise,
                receipt=order.order_code,
                currency="INR",
                notes={"medhira_order_code": order.order_code},
                transfers=route_transfers,
            )
        except RazorpayError as exc:
            db.rollback()
            raise HTTPException(status_code=502, detail=str(exc))

        try:
            returned_amount = int(rzp_order.get("amount", -1))
        except (TypeError, ValueError):
            returned_amount = -1
        returned_currency = str(rzp_order.get("currency") or "").upper()
        if returned_amount != amount_paise or returned_currency != "INR":
            db.rollback()
            logger.error(
                "razorpay_create_order_mismatch order=%s expected_amount=%s got_amount=%s got_currency=%s",
                order.order_code,
                amount_paise,
                returned_amount,
                returned_currency,
            )
            raise HTTPException(
                status_code=502,
                detail="Razorpay returned mismatched order details. Please try again.",
            )

        order.payment_ref = str(rzp_order["id"])
        db.commit()

        return {
            "key_id": cfg.razorpay_key_id,
            "razorpay_order_id": order.payment_ref,
            "order_code": order.order_code,
            "amount": amount_paise,
            "currency": returned_currency,
            "total_amount": total_rupees,
            "mode": "test",
            "prefill": {"name": user.name, "email": user.email},
        }

    @app.post("/api/checkout/razorpay/verify")
    def razorpay_verify_payment(
        payload: RazorpayVerifyRequest,
        request: Request,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        ip = _client_ip(request)
        _check_rate_limit(f"rzp_verify:user:{user.id}", 20, 15 * 60)
        _check_rate_limit(f"rzp_verify:ip:{ip}", 30, 15 * 60)

        # Check server config BEFORE touching any order row so a missing or
        # rotated secret returns 503 instead of permanently failing real payments.
        if not is_razorpay_configured(cfg) or not is_razorpay_test_key(cfg.razorpay_key_id):
            raise HTTPException(
                status_code=503,
                detail="Razorpay test-mode verification is temporarily unavailable. Your order was not marked failed.",
            )

        rzp_order_id = payload.razorpay_order_id.strip()
        rzp_payment_id = payload.razorpay_payment_id.strip()
        rzp_signature = payload.razorpay_signature.strip()

        order = db.scalar(
            select(Order).where(
                Order.buyer_id == user.id,
                Order.payment_provider == "razorpay",
                or_(
                    Order.payment_ref == rzp_order_id,
                    Order.payment_ref.startswith(f"{rzp_order_id}|", autoescape=True),
                ),
            )
        )
        if not order or not order.payment_ref or not (
            order.payment_ref == rzp_order_id or order.payment_ref.startswith(f"{rzp_order_id}|")
        ):
            raise HTTPException(status_code=404, detail="Razorpay order not found.")

        valid = verify_razorpay_signature(
            cfg.razorpay_key_secret,
            order_id=rzp_order_id,
            payment_id=rzp_payment_id,
            signature=rzp_signature,
        )
        if not valid:
            # Never overwrite an already-paid order with a spoofed bad signature.
            if order.status == "pending":
                order.status = "failed"
                db.commit()
            raise HTTPException(
                status_code=400,
                detail="Payment signature verification failed. No book was added to your library.",
            )

        order_id = order.id
        buyer_user_id = user.id
        expected_amount_paise = order.total_amount * 100
        expected_ref = f"{rzp_order_id}|{rzp_payment_id}"

        def _order_payload(ord_obj: Order, ord_items: list[OrderItem]) -> dict:
            return {
                "order": {
                    "order_code": ord_obj.order_code,
                    "status": ord_obj.status,
                    "payment_provider": ord_obj.payment_provider,
                    "payment_ref": ord_obj.payment_ref,
                    "total_amount": ord_obj.total_amount,
                    "gateway_fee_total": sum(it.gateway_fee for it in ord_items),
                    "items": _serialize_order_items(ord_items),
                }
            }

        def _load_fresh_order_and_items(*, lock: bool = False) -> tuple[Order | None, list[OrderItem]]:
            # End any stale read snapshot (especially on SQLite) before re-reading.
            db.rollback()
            stmt = (
                select(Order)
                .where(Order.id == order_id)
                .execution_options(populate_existing=True)
            )
            if lock and db.get_bind().dialect.name != "sqlite":
                stmt = stmt.with_for_update()
            fresh = db.scalar(stmt)
            if not fresh:
                return None, []
            fresh_items = db.scalars(
                select(OrderItem)
                .where(OrderItem.order_id == fresh.id)
                .execution_options(populate_existing=True)
            ).all()
            return fresh, fresh_items

        def _paid_or_refunded_outcome(fresh: Order, fresh_items: list[OrderItem]) -> dict | None:
            if fresh.status == "paid":
                if fresh.payment_ref != expected_ref:
                    raise HTTPException(
                        status_code=409,
                        detail="This order was already paid with another payment ID.",
                    )
                return _order_payload(fresh, fresh_items)
            if "|refunded:" in (fresh.payment_ref or ""):
                raise HTTPException(
                    status_code=409,
                    detail="This payment was already refunded because you already owned one of the books.",
                )
            if "|refund_in_progress" in (fresh.payment_ref or ""):
                raise HTTPException(
                    status_code=409,
                    detail="A test-mode refund is already being processed for this duplicate payment.",
                )
            return None

        items = db.scalars(select(OrderItem).where(OrderItem.order_id == order_id)).all()
        already_settled = _paid_or_refunded_outcome(order, items)
        if already_settled is not None:
            return already_settled

        # Confirm directly with Razorpay that the payment is captured for this
        # exact order ID, currency, and amount before unlocking any books.
        try:
            payment = fetch_razorpay_payment(cfg, payment_id=rzp_payment_id)
        except RazorpayError as exc:
            # Do NOT mark the order failed on a transient Razorpay API error.
            raise HTTPException(status_code=502, detail=str(exc))

        try:
            paid_amount_paise = int(payment.get("amount", -1))
        except (TypeError, ValueError):
            paid_amount_paise = -1
        paid_order_id = str(payment.get("order_id") or "")
        paid_currency = str(payment.get("currency") or "").upper()
        paid_status = str(payment.get("status") or "").lower()

        # Re-read the latest order state right after the external HTTP fetch
        # so a concurrent winning verify is never downgraded or refunded.
        fresh_order, items = _load_fresh_order_and_items(lock=True)
        if not fresh_order:
            raise HTTPException(status_code=404, detail="Razorpay order not found.")
        order = fresh_order
        already_settled = _paid_or_refunded_outcome(order, items)
        if already_settled is not None:
            return already_settled

        if paid_order_id != rzp_order_id or paid_currency != "INR" or paid_amount_paise != expected_amount_paise:
            if order.status == "pending":
                order.status = "failed"
                db.commit()
            raise HTTPException(
                status_code=400,
                detail="Payment amount or order details did not match. No book was added to your library.",
            )

        if paid_status == "authorized":
            # Keep pending so verification can succeed once Razorpay captures it.
            raise HTTPException(
                status_code=409,
                detail="Payment is authorized but not yet captured by Razorpay. Please try verifying again shortly.",
            )

        if paid_status != "captured":
            if order.status == "pending":
                order.status = "failed"
                db.commit()
            raise HTTPException(
                status_code=400,
                detail="Payment was not captured by Razorpay. No book was added to your library.",
            )

        # Recovery: both "pending" and previously "failed" orders can complete
        # once signature + Razorpay capture + exact amount are all confirmed.
        for it in items:
            exists = db.scalar(
                select(LibraryEntry.id).where(
                    LibraryEntry.user_id == buyer_user_id, LibraryEntry.book_id == it.book_id
                )
            )
            if exists:
                # Issue #69: re-read order right before refunding so a concurrent
                # winning verify of THIS exact order/payment returns 200 instead.
                latest_order, latest_items = _load_fresh_order_and_items(lock=True)
                if not latest_order:
                    raise HTTPException(status_code=404, detail="Razorpay order not found.")
                settled = _paid_or_refunded_outcome(latest_order, latest_items)
                if settled is not None:
                    return settled
                outcome, detail_or_order = _attempt_duplicate_payment_refund(
                    db=db,
                    order=latest_order,
                    rzp_order_id=rzp_order_id,
                    rzp_payment_id=rzp_payment_id,
                    reason=f"You already own '{it.title_snapshot}'.",
                )
                if outcome == "already_paid" and detail_or_order is not None:
                    return _order_payload(detail_or_order, latest_items)
                raise HTTPException(status_code=409, detail=str(detail_or_order))

        order.status = "paid"
        order.payment_ref = expected_ref
        for it in items:
            db.add(LibraryEntry(user_id=buyer_user_id, book_id=it.book_id, order_id=order.id))

        try:
            db.commit()
        except IntegrityError:
            latest_order, latest_items = _load_fresh_order_and_items(lock=True)
            if latest_order:
                # Issue #69: if the concurrent winner was THIS exact order/payment,
                # return the paid order cleanly instead of refunding it!
                settled = _paid_or_refunded_outcome(latest_order, latest_items)
                if settled is not None:
                    return settled
                outcome, detail_or_order = _attempt_duplicate_payment_refund(
                    db=db,
                    order=latest_order,
                    rzp_order_id=rzp_order_id,
                    rzp_payment_id=rzp_payment_id,
                    reason="You already own one of these books.",
                )
                if outcome == "already_paid" and detail_or_order is not None:
                    return _order_payload(detail_or_order, latest_items)
                raise HTTPException(status_code=409, detail=str(detail_or_order))
            raise HTTPException(status_code=409, detail="You already own one of these books.")

        _sync_order_route_transfers(db, items, rzp_payment_id)
        return _order_payload(order, items)

    @app.post("/api/checkout/razorpay/fail")
    def razorpay_mark_failed(
        payload: RazorpayFailRequest,
        request: Request,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        ip = _client_ip(request)
        _check_rate_limit(f"rzp_fail:user:{user.id}", 20, 15 * 60)
        _check_rate_limit(f"rzp_fail:ip:{ip}", 30, 15 * 60)

        rzp_order_id = payload.razorpay_order_id.strip()
        order = db.scalar(
            select(Order).where(
                Order.buyer_id == user.id,
                Order.payment_provider == "razorpay",
                Order.payment_ref == rzp_order_id,
            )
        )
        if not order:
            raise HTTPException(status_code=404, detail="Razorpay order not found.")
        if order.status == "pending":
            order.status = "failed"
            db.commit()
            safe_reason = re.sub(r"[\r\n\t]+", " ", str(payload.reason or "")).strip()[:120]
            logger.info(
                "razorpay_order_marked_failed order=%s reason=%s",
                order.order_code,
                safe_reason or "unspecified",
            )
        return {"ok": True, "status": order.status}

    @app.get("/api/library")
    def get_library(user: User = Depends(require_user), db: Session = Depends(get_db)):
        rows = db.execute(
            select(LibraryEntry, Book, Order)
            .join(Book, Book.id == LibraryEntry.book_id)
            .outerjoin(Order, Order.id == LibraryEntry.order_id)
            .where(LibraryEntry.user_id == user.id)
            .order_by(LibraryEntry.purchased_at.desc())
        ).all()
        return {
            "entries": [
                {
                    "purchased_at": ensure_utc(entry.purchased_at).isoformat(),
                    "order_code": order.order_code if order else None,
                    "order_status": order.status if order else None,
                    "payment_provider": order.payment_provider if order else None,
                    "book": _serialize_book(book),
                }
                for entry, book, order in rows
            ]
        }

    # ---------- Buyer Reviews & Seller Reports ----------

    @app.get("/api/reviews/{book_id}")
    def list_reviews(book_id: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
        rows = db.execute(
            select(Review, User.name)
            .join(User, User.id == Review.user_id)
            .where(Review.book_id == book_id, Review.is_hidden.is_(False))
            .order_by(Review.updated_at.desc())
        ).all()
        items = [
            {
                "id": rev.id,
                "user_id": rev.user_id,
                "buyer_name": name,
                "rating": rev.rating,
                "comment": rev.comment,
                "updated_at": ensure_utc(rev.updated_at).isoformat(),
                "is_mine": bool(user and user.id == rev.user_id),
            }
            for rev, name in rows
        ]
        count = len(items)
        avg = round(sum(i["rating"] for i in items) / count, 1) if count > 0 else 0.0
        return {"count": count, "average": avg, "reviews": items}

    @app.post("/api/reviews/{book_id}")
    def upsert_review(
        book_id: str,
        payload: ReviewRequest,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ):
        owns = db.scalar(
            select(LibraryEntry).where(LibraryEntry.user_id == user.id, LibraryEntry.book_id == book_id)
        )
        if not owns:
            raise HTTPException(status_code=403, detail="Only buyers who own this book can rate or comment on it.")
        existing = db.scalar(
            select(Review).where(Review.book_id == book_id, Review.user_id == user.id)
        )
        if existing:
            existing.rating = payload.rating
            existing.comment = payload.comment
        else:
            existing = Review(book_id=book_id, user_id=user.id, rating=payload.rating, comment=payload.comment)
            db.add(existing)
        db.commit()
        return {"ok": True}

    @app.post("/api/reviews/{review_id}/report")
    def report_review(
        review_id: int,
        payload: ReviewReportRequest,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        review = db.get(Review, review_id)
        if not review:
            raise HTTPException(status_code=404, detail="Review not found.")
        book = db.get(Book, review.book_id)
        if not book or book.seller_id != seller.seller_id:
            raise HTTPException(status_code=403, detail="You can only report reviews on your own books.")
        review.report_reason = payload.reason
        review.reported_by_seller_id = seller.seller_id
        db.commit()
        return {"ok": True}

    # ---------- Isolated Seller Orders & Feedback ----------

    @app.patch("/api/seller/payout-account")
    def update_seller_payout_account(
        payload: SellerPayoutAccountRequest,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        """Store ONLY the seller's Razorpay Route linked account ID (acc_...).

        Bank account numbers, IFSC codes, and UPI IDs are NEVER accepted or stored
        by Medhira — they live solely with Razorpay Route onboarding/KYC.
        """
        taken = db.scalar(
            select(User.id).where(
                User.razorpay_account_id == payload.razorpay_account_id,
                User.id != seller.id,
            )
        )
        if taken:
            raise HTTPException(
                status_code=409,
                detail="That Razorpay linked account ID is already connected to another seller account.",
            )
        seller.razorpay_account_id = payload.razorpay_account_id
        db.commit()
        db.refresh(seller)
        return {"user": _serialize_user(seller)}

    @app.delete("/api/seller/payout-account")
    def clear_seller_payout_account(
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        seller.razorpay_account_id = None
        db.commit()
        db.refresh(seller)
        return {"user": _serialize_user(seller)}

    @app.get("/api/seller/orders")
    def seller_orders(seller: User = Depends(require_seller), db: Session = Depends(get_db)):
        rows = db.execute(
            select(OrderItem, Order)
            .join(Order, Order.id == OrderItem.order_id)
            .where(
                OrderItem.seller_id == seller.seller_id,
                Order.status.in_(("sample_paid", "paid")),
            )
            .order_by(Order.created_at.desc())
        ).all()
        return {
            "orders": [
                {
                    "order_code": order.order_code,
                    "buyer_name": order.buyer_name,
                    "title": item.title_snapshot,
                    "price": item.price_snapshot,
                    "gateway_fee": item.gateway_fee,
                    "commission_20": item.commission_20,
                    "seller_share_80": item.seller_share_80,
                    "payment_provider": order.payment_provider,
                    "status": order.status,
                    "transfer_id": item.transfer_id,
                    "transfer_status": item.transfer_status,
                    "created_at": ensure_utc(order.created_at).isoformat(),
                }
                for item, order in rows
            ]
        }

    @app.post("/api/seller/feedback", status_code=201)
    def submit_feedback(
        payload: FeedbackRequest,
        seller: User = Depends(require_seller),
        db: Session = Depends(get_db),
    ):
        db.add(SellerFeedback(seller_id=seller.seller_id, message=payload.message))
        db.commit()
        return {"ok": True, "message": "Feedback sent privately to Akash Prabhu (AKASH-001)."}

    # ---------- Owner Dashboard (AKASH-001 ONLY) ----------

    @app.get("/api/owner/feedback")
    def list_owner_feedback(owner: User = Depends(require_owner), db: Session = Depends(get_db)):
        rows = db.scalars(select(SellerFeedback).order_by(SellerFeedback.created_at.desc())).all()
        return {
            "feedback": [
                {
                    "id": r.id,
                    "seller_id": r.seller_id,
                    "message": r.message,
                    "created_at": ensure_utc(r.created_at).isoformat(),
                }
                for r in rows
            ]
        }

    @app.get("/api/owner/analytics")
    def owner_analytics(owner: User = Depends(require_owner), db: Session = Depends(get_db)):
        # Only real sellers count here — AKASH-001 is the store owner, not a seller.
        seller_users = db.scalars(
            select(User).where(User.role == "seller", User.seller_id.is_not(None))
        ).all()
        buyers_count = db.scalar(select(func.count(User.id)).where(User.role == "buyer")) or 0
        books_count = db.scalar(select(func.count(Book.id)).where(Book.is_deleted.is_(False))) or 0
        orders_count = db.scalar(
            select(func.count(Order.id)).where(Order.status.in_(("sample_paid", "paid")))
        ) or 0
        all_orders_count = db.scalar(select(func.count(Order.id))) or 0
        reviews_count = db.scalar(select(func.count(Review.id))) or 0
        feedback_count = db.scalar(select(func.count(SellerFeedback.id))) or 0
        # Only completed orders (paid or sample_paid) count toward revenue, fee, and payouts.
        rev_sum, fee_sum, comm_sum, share_sum = db.execute(
            select(
                func.coalesce(func.sum(OrderItem.price_snapshot), 0),
                func.coalesce(func.sum(OrderItem.gateway_fee), 0),
                func.coalesce(func.sum(OrderItem.commission_20), 0),
                func.coalesce(func.sum(OrderItem.seller_share_80), 0),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.status.in_(("sample_paid", "paid")))
        ).one()

        payout_rows = db.execute(
            select(OrderItem.transfer_status, func.count(OrderItem.id))
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.payment_provider == "razorpay", Order.status == "paid")
            .group_by(OrderItem.transfer_status)
        ).all()
        payout_counts = {str(st or "unlinked"): int(cnt) for st, cnt in payout_rows}

        return {
            "totals": {
                "total_revenue": int(rev_sum),
                "total_gateway_fee": int(fee_sum),
                "total_commission": int(comm_sum),
                "total_seller_payout": int(share_sum),
                "payout_processed_count": payout_counts.get("processed", 0),
                "payout_pending_count": payout_counts.get("pending", 0) + payout_counts.get("created", 0),
                "payout_failed_count": payout_counts.get("failed", 0) + payout_counts.get("reversed", 0),
                "payout_unlinked_count": payout_counts.get("unlinked", 0),
                "sellers_count": len(seller_users),
                "buyers_count": int(buyers_count),
                "books_count": int(books_count),
                "orders_count": int(orders_count),
                "all_orders_count": int(all_orders_count),
                "reviews_count": int(reviews_count),
                "feedback_count": int(feedback_count),
            },
            "sellers": [
                {
                    "seller_id": s.seller_id,
                    "name": s.name,
                    "city": s.city,
                    "role": s.role,
                    "razorpay_account_id": s.razorpay_account_id,
                }
                for s in seller_users
            ],
        }

    @app.get("/api/seller/reviews")
    def seller_reviews(seller: User = Depends(require_seller), db: Session = Depends(get_db)):
        rows = db.execute(
            select(Review, Book.title, User.name)
            .join(Book, Book.id == Review.book_id)
            .join(User, User.id == Review.user_id)
            .where(Book.seller_id == seller.seller_id)
            .order_by(Review.updated_at.desc())
        ).all()
        return {
            "reviews": [
                {
                    "id": r.id,
                    "book_id": r.book_id,
                    "book_title": book_title,
                    "buyer_name": buyer_name,
                    "rating": r.rating,
                    "comment": r.comment,
                    "is_hidden": r.is_hidden,
                    "report_reason": r.report_reason,
                    "updated_at": ensure_utc(r.updated_at).isoformat(),
                }
                for r, book_title, buyer_name in rows
            ]
        }

    @app.get("/api/owner/reviews")
    def owner_reviews(
        reported_only: bool = Query(default=False),
        owner: User = Depends(require_owner),
        db: Session = Depends(get_db),
    ):
        stmt = (
            select(Review, Book.title, Book.seller_id, User.name)
            .join(Book, Book.id == Review.book_id)
            .join(User, User.id == Review.user_id)
            .order_by(Review.updated_at.desc())
        )
        if reported_only:
            stmt = stmt.where(Review.report_reason.is_not(None))
        rows = db.execute(stmt).all()
        return {
            "reviews": [
                {
                    "id": r.id,
                    "book_id": r.book_id,
                    "book_title": book_title,
                    "seller_id": seller_id,
                    "buyer_name": buyer_name,
                    "rating": r.rating,
                    "comment": r.comment,
                    "is_hidden": r.is_hidden,
                    "report_reason": r.report_reason,
                    "reported_by_seller_id": r.reported_by_seller_id,
                    "updated_at": ensure_utc(r.updated_at).isoformat(),
                }
                for r, book_title, seller_id, buyer_name in rows
            ]
        }

    @app.patch("/api/owner/reviews/{review_id}")
    def owner_moderate_review(
        review_id: int,
        payload: ReviewModerationRequest,
        owner: User = Depends(require_owner),
        db: Session = Depends(get_db),
    ):
        rev = db.get(Review, review_id)
        if not rev:
            raise HTTPException(status_code=404, detail="Review not found.")
        rev.is_hidden = payload.is_hidden
        db.commit()
        return {"ok": True, "is_hidden": rev.is_hidden}

    @app.delete("/api/owner/reviews/{review_id}")
    def owner_delete_review(
        review_id: int,
        owner: User = Depends(require_owner),
        db: Session = Depends(get_db),
    ):
        rev = db.get(Review, review_id)
        if not rev:
            raise HTTPException(status_code=404, detail="Review not found.")
        db.delete(rev)
        db.commit()
        return {"ok": True}

    @app.get("/api/owner/buyers")
    def owner_buyers(owner: User = Depends(require_owner), db: Session = Depends(get_db)):
        rows = db.scalars(select(User).where(User.role == "buyer").order_by(User.created_at.desc())).all()
        return {
            "buyers": [
                {
                    "id": u.id,
                    "name": u.name,
                    "email": u.email,
                    "books_bought": int(
                        db.scalar(select(func.count(LibraryEntry.id)).where(LibraryEntry.user_id == u.id)) or 0
                    ),
                    "created_at": ensure_utc(u.created_at).isoformat(),
                }
                for u in rows
            ]
        }

    @app.get("/api/owner/orders")
    def owner_orders(owner: User = Depends(require_owner), db: Session = Depends(get_db)):
        orders = db.scalars(select(Order).order_by(Order.created_at.desc())).all()
        out = []
        for o in orders:
            items = db.scalars(select(OrderItem).where(OrderItem.order_id == o.id)).all()
            out.append(
                {
                    "order_code": o.order_code,
                    "buyer_name": o.buyer_name,
                    "buyer_email": o.buyer_email,
                    "status": o.status,
                    "payment_provider": o.payment_provider,
                    "payment_ref": o.payment_ref,
                    "total_amount": o.total_amount,
                    "gateway_fee_total": sum(it.gateway_fee for it in items),
                    "commission_total": sum(it.commission_20 for it in items),
                    "seller_share_total": sum(it.seller_share_80 for it in items),
                    "created_at": ensure_utc(o.created_at).isoformat(),
                    "items": [
                        {
                            "title": it.title_snapshot,
                            "seller_id": it.seller_id,
                            "price": it.price_snapshot,
                            "gateway_fee": it.gateway_fee,
                            "commission_20": it.commission_20,
                            "seller_share_80": it.seller_share_80,
                            "transfer_account_id": it.transfer_account_id,
                            "transfer_id": it.transfer_id,
                            "transfer_status": it.transfer_status,
                        }
                        for it in items
                    ],
                }
            )
        return {"orders": out}

    @app.post("/api/owner/orders/{order_code}/refresh-payouts")
    def owner_refresh_order_payouts(
        order_code: str,
        owner: User = Depends(require_owner),
        db: Session = Depends(get_db),
    ):
        """Re-fetch live Razorpay Route transfer statuses for a paid Razorpay order."""
        order = db.scalar(select(Order).where(Order.order_code == order_code))
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")
        if order.payment_provider != "razorpay" or not order.payment_ref or "|" not in order.payment_ref:
            raise HTTPException(status_code=400, detail="Only paid Razorpay orders have Route transfer statuses.")
        parts = order.payment_ref.split("|")
        rzp_payment_id = parts[1] if len(parts) >= 2 else ""
        items = db.scalars(select(OrderItem).where(OrderItem.order_id == order.id)).all()
        _sync_order_route_transfers(db, items, rzp_payment_id)
        return {"ok": True, "items": _serialize_order_items(items)}

    @app.get("/api/owner/books")
    def owner_books(owner: User = Depends(require_owner), db: Session = Depends(get_db)):
        rows = db.scalars(
            select(Book).where(Book.is_deleted.is_(False)).order_by(Book.created_at.asc(), Book.id.asc())
        ).all()
        return {"books": [_serialize_book(b, include_owner_fields=True) for b in rows]}

    @app.patch("/api/owner/books/{book_id}/visibility")
    def owner_set_book_visibility(
        book_id: str,
        payload: BookVisibilityRequest,
        owner: User = Depends(require_owner),
        db: Session = Depends(get_db),
    ):
        """Owner hides/unhides any seller's book. Buyers who already own it keep it."""
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        book.is_hidden = payload.is_hidden
        db.commit()
        db.refresh(book)
        return {"book": _serialize_book(book, include_owner_fields=True)}

    @app.delete("/api/owner/books/{book_id}")
    def owner_delete_book(
        book_id: str,
        owner: User = Depends(require_owner),
        db: Session = Depends(get_db),
    ):
        """Owner removes any seller's book from the store (soft-delete, like a
        seller deleting their own book: existing buyers keep their copy)."""
        book = db.get(Book, book_id)
        if not book or book.is_deleted:
            raise HTTPException(status_code=404, detail="Book not found.")
        book.is_deleted = True
        book.is_hidden = True
        _unlink_if_unused(db, book)
        db.commit()
        return {"ok": True}

    return app


app = create_app()
