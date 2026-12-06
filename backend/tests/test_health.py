import asyncio

import httpx
import pytest

from app.main import allowed_origins, app


def request(method: str, path: str, headers: dict[str, str] | None = None, json=None):
    async def send():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://test"
        ) as client:
            return await client.request(method, path, headers=headers, json=json)

    return asyncio.run(send())


def test_health():
    response = request("GET", "/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_swagger_and_openapi():
    assert request("GET", "/docs").status_code == 200
    assert "get" in request("GET", "/openapi.json").json()["paths"]["/health"]


@pytest.mark.parametrize("origin", ["http://localhost:3000", "http://127.0.0.1:3000"])
def test_local_cors_preflight(origin):
    response = request(
        "OPTIONS",
        "/health",
        headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_unlisted_origin_is_rejected():
    response = request(
        "OPTIONS",
        "/health",
        headers={
            "Origin": "https://example.com",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_production_cors_uses_only_the_configured_origin():
    assert allowed_origins("production", "https://skyops.example.com/") == [
        "https://skyops.example.com"
    ]


@pytest.mark.parametrize(
    "origin",
    [
        "",
        "*",
        "https://*.example.com",
        "http://skyops.example.com",
        "https://example.com/path",
    ],
)
def test_production_cors_requires_an_explicit_https_origin(origin):
    with pytest.raises(RuntimeError, match="FRONTEND_ORIGIN"):
        allowed_origins("production", origin)
