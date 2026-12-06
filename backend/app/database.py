import os
import ssl
from collections.abc import Iterator
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock

from dotenv import load_dotenv
from fastapi import HTTPException
from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, OperationalError, TimeoutError
from sqlalchemy.orm import Session


class DatabaseConfigurationError(RuntimeError):
    pass


engine_lock = Lock()


def is_vercel() -> bool:
    return os.environ.get("VERCEL") == "1"


def is_production() -> bool:
    return is_vercel() or os.environ.get("SKYOPS_ENV") == "production"


@lru_cache
def load_settings() -> None:
    if not is_vercel():
        load_dotenv(Path(__file__).resolve().parents[1] / ".env")


@lru_cache
def runtime_engine():
    return create_database_engine(
        os.environ.get("DATABASE_URL", ""),
        serverless=is_production(),
        ca_pem=os.environ.get("SUPABASE_DB_CA_PEM"),
    )


def get_engine():
    load_settings()
    with engine_lock:
        return runtime_engine()


def create_database_engine(
    database_url: str, *, serverless: bool = False, ca_pem: str | None = None
):
    try:
        url = make_url(database_url)
    except (ArgumentError, ValueError):
        raise DatabaseConfigurationError(
            "Set DATABASE_URL to a valid PostgreSQL URL."
        ) from None

    if url.get_backend_name() not in {"postgres", "postgresql"} or not url.host:
        raise DatabaseConfigurationError("Set DATABASE_URL to a valid PostgreSQL URL.")

    pool_options = {}
    if serverless:
        if not url.host.endswith(".pooler.supabase.com") or url.port != 6543:
            raise DatabaseConfigurationError(
                "Use the Supabase transaction pooler on Vercel."
            )
        if not ca_pem:
            raise DatabaseConfigurationError(
                "Set SUPABASE_DB_CA_PEM to the Supabase database CA certificate."
            )
        try:
            ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT).load_verify_locations(cadata=ca_pem)
        except (ValueError, ssl.SSLError):
            raise DatabaseConfigurationError(
                "SUPABASE_DB_CA_PEM must contain a valid PEM certificate."
            ) from None
        url = url.difference_update_query(["sslrootcert"]).update_query_dict(
            {"sslmode": "verify-full"}
        )
        pool_options = {
            "pool_size": 2,
            "max_overflow": 0,
            "pool_timeout": 3,
            "pool_recycle": 240,
        }
    elif url.host not in {"localhost", "127.0.0.1", "::1"}:
        url = url.update_query_dict({"sslmode": url.query.get("sslmode", "require")})

    engine = create_engine(
        url.set(drivername="postgresql+psycopg"),
        connect_args={"connect_timeout": 8, "prepare_threshold": None},
        pool_pre_ping=True,
        hide_parameters=True,
        **pool_options,
    )
    if serverless:

        @event.listens_for(engine, "do_connect")
        def connect_with_supabase_ca(dialect, _record, args, params):
            # libpq reads a CA file during the TLS handshake.
            with TemporaryDirectory() as directory:
                path = Path(directory) / "supabase-ca.crt"
                path.write_text(ca_pem, encoding="ascii")
                return dialect.connect(*args, **(params | {"sslrootcert": str(path)}))

    return engine


def get_session() -> Iterator[Session]:
    try:
        with Session(get_engine(), expire_on_commit=False) as session:
            yield session
    except DatabaseConfigurationError:
        raise HTTPException(503, "Database is not configured.") from None
    except OperationalError:
        raise HTTPException(503, "Database is unavailable.") from None
    except TimeoutError:
        raise HTTPException(503, "Database is busy. Try again shortly.") from None
