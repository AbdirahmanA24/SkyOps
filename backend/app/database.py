import os
from collections.abc import Iterator
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, OperationalError
from sqlalchemy.orm import Session


class DatabaseConfigurationError(RuntimeError):
    pass


@lru_cache
def load_settings() -> None:
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")


@lru_cache
def get_engine():
    load_settings()
    return create_database_engine(os.environ.get("DATABASE_URL", ""))


def create_database_engine(database_url: str):
    try:
        url = make_url(database_url)
    except (ArgumentError, ValueError):
        raise DatabaseConfigurationError(
            "Set DATABASE_URL to a valid PostgreSQL URL."
        ) from None

    if url.get_backend_name() not in {"postgres", "postgresql"} or not url.host:
        raise DatabaseConfigurationError("Set DATABASE_URL to a valid PostgreSQL URL.")

    if url.host not in {"localhost", "127.0.0.1", "::1"}:
        url = url.update_query_dict({"sslmode": url.query.get("sslmode", "require")})

    return create_engine(
        url.set(drivername="postgresql+psycopg"),
        connect_args={"connect_timeout": 8, "prepare_threshold": None},
        pool_pre_ping=True,
        hide_parameters=True,
    )


def get_session() -> Iterator[Session]:
    try:
        with Session(get_engine(), expire_on_commit=False) as session:
            yield session
    except DatabaseConfigurationError:
        raise HTTPException(503, "Database is not configured.") from None
    except OperationalError:
        raise HTTPException(503, "Database is unavailable.") from None
