"""SQLAlchemy engine and session helpers (SQLite locally, Postgres in production)."""
from __future__ import annotations

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Base(DeclarativeBase):
    pass


def normalize_database_url(database_url: str) -> str:
    url = str(database_url or "").strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://") and "+psycopg" not in url:
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def create_app_engine(database_url: str) -> Engine:
    url = normalize_database_url(database_url)
    is_sqlite = url.startswith("sqlite")
    kwargs = {"connect_args": {"check_same_thread": False}} if is_sqlite else {}
    engine = create_engine(url, future=True, **kwargs)
    if is_sqlite:
        @event.listens_for(engine, "connect")
        def _enable_sqlite_fks(dbapi_conn, _connection_record):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return engine


def _ensure_column(engine: Engine, table: str, column: str, sql_def: str) -> None:
    inspector = inspect(engine)
    if table not in inspector.get_table_names():
        return
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {column} {sql_def}"))
        return
    cols = {c["name"] for c in inspector.get_columns(table)}
    if column not in cols:
        try:
            with engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {sql_def}"))
        except OperationalError as exc:
            # Safe if a concurrent worker added the column right between inspect and ALTER.
            if "duplicate column" not in str(exc).lower():
                raise


def ensure_schema_migrations(engine: Engine) -> None:
    """Safely and atomically add new columns to existing deployments."""
    _ensure_column(engine, "order_items", "gateway_fee", "INTEGER NOT NULL DEFAULT 0")
    _ensure_column(engine, "users", "razorpay_account_id", "VARCHAR(64)")
    _ensure_column(engine, "order_items", "transfer_account_id", "VARCHAR(64)")
    _ensure_column(engine, "order_items", "transfer_id", "VARCHAR(64)")
    _ensure_column(engine, "order_items", "transfer_status", "VARCHAR(32)")


def make_session_factory(engine: Engine) -> sessionmaker:
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
