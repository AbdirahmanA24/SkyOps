from types import SimpleNamespace

import httpx
import pytest
from test_health import request

from app import auth
from app.database import get_session
from app.main import app


@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "DELETE"])
@pytest.mark.parametrize("resource", ["aircraft", "flights", "disruptions"])
def test_operations_require_token(method, resource):
    suffix = "/sample" if method in {"PUT", "DELETE"} else ""
    assert request(method, f"/{resource}{suffix}").status_code == 401


@pytest.mark.parametrize(
    ("auth_status", "user", "expected"),
    [
        (401, {}, 401),
        (200, {"id": "user", "role": "authenticated", "app_metadata": {}}, 403),
        (
            200,
            {
                "id": "user",
                "role": "authenticated",
                "user_metadata": {"skyops_operator": True},
            },
            403,
        ),
        (
            200,
            {
                "id": "user",
                "role": "authenticated",
                "app_metadata": {"skyops_operator": True},
            },
            200,
        ),
        (500, {}, 503),
    ],
)
def test_operator_authorization(monkeypatch, auth_status, user, expected):
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "public-test-key")

    def respond(auth_request):
        assert auth_request.url.path == "/auth/v1/user"
        assert auth_request.headers["authorization"] == "Bearer test-token"
        assert auth_request.headers["apikey"] == "public-test-key"
        return httpx.Response(auth_status, json=user)

    monkeypatch.setattr(
        auth,
        "httpx",
        SimpleNamespace(
            AsyncClient=lambda **kwargs: httpx.AsyncClient(
                transport=httpx.MockTransport(respond), **kwargs
            ),
            RequestError=httpx.RequestError,
        ),
    )
    monkeypatch.setitem(
        app.dependency_overrides,
        get_session,
        lambda: SimpleNamespace(scalars=lambda query: []),
    )
    response = request(
        "GET", "/flights", headers={"Authorization": "Bearer test-token"}
    )
    assert response.status_code == expected
    if expected == 200:
        assert response.json() == []
