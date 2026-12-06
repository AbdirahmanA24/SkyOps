from pathlib import Path

import certifi
import pytest
from fastapi import HTTPException
from sqlalchemy.exc import TimeoutError

from app import database

POOLER = "postgresql://operator@aws-0-example.pooler.supabase.com:6543/postgres"


def test_vercel_enforces_production_and_skips_local_dotenv(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("SKYOPS_ENV", "development")

    def unexpected_load(*args):
        pytest.fail("Vercel must use injected environment variables.")

    monkeypatch.setattr(database, "load_dotenv", unexpected_load)
    database.load_settings.cache_clear()
    try:
        database.load_settings()
        assert database.is_production()
    finally:
        database.load_settings.cache_clear()


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://operator@aws-0-example.pooler.supabase.com:5432/postgres",
        "postgresql://operator@db.example.supabase.co:5432/postgres",
    ],
)
def test_serverless_requires_transaction_pooler(url):
    with pytest.raises(database.DatabaseConfigurationError, match="transaction pooler"):
        database.create_database_engine(url, serverless=True)


@pytest.mark.parametrize("ca", [None, "invalid certificate"])
def test_serverless_rejects_missing_or_invalid_ca(ca):
    with pytest.raises(database.DatabaseConfigurationError, match="SUPABASE_DB_CA_PEM"):
        database.create_database_engine(POOLER, serverless=True, ca_pem=ca)


def test_serverless_connection_uses_bounded_pool_and_verified_tls(monkeypatch):
    pem = Path(certifi.where()).read_text(encoding="utf-8")
    engine = database.create_database_engine(
        POOLER + "?sslmode=disable&sslrootcert=discard",
        serverless=True,
        ca_pem=pem,
    )
    files = []

    def fail_connect(*args, **params):
        path = Path(params["sslrootcert"])
        files.append(path)
        assert path.read_text(encoding="ascii") == pem
        assert params["sslmode"] == "verify-full"
        assert params["prepare_threshold"] is None
        raise TimeoutError()

    monkeypatch.setattr(engine.dialect, "connect", fail_connect)
    try:
        assert engine.pool.size() == 2
        assert engine.pool.timeout() == 3
        with pytest.raises(TimeoutError):
            engine.connect()
        assert len(files) == 1 and not files[0].exists()
        assert engine.pool.checkedout() == 0
    finally:
        engine.dispose()


def test_pool_exhaustion_returns_service_unavailable(monkeypatch):
    monkeypatch.setattr(
        database, "get_engine", lambda: database.create_database_engine(POOLER)
    )

    sessions = database.get_session()
    next(sessions)
    with pytest.raises(HTTPException) as error:
        sessions.throw(TimeoutError())
    assert error.value.status_code == 503
