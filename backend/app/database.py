"""SQLAlchemy engine and session helpers (SQLite locally, Postgres in production)."""
from __future__ import annotations

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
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


def ensure_schema_migrations(engine: Engine) -> None:
    """Safely add new columns to existing deployments without dropping data."""
    inspector = inspect(engine)
    if "order_items" in inspector.get_table_names():
        cols = {c["name"] for c in inspector.get_columns("order_items")}
        if "gateway_fee" not in cols:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE order_items ADD COLUMN gateway_fee INTEGER NOT NULL DEFAULT 0")
                )


def make_session_factory(engine: Engine) -> sessionmaker:
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
