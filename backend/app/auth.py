import os
from typing import Annotated

import httpx
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.database import load_settings

bearer = HTTPBearer(auto_error=False)
DEMO_TOKEN_PREFIX = "skyops-demo-v1."


async def require_operator(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    unauthorized = HTTPException(
        401, "Sign in to continue.", headers={"WWW-Authenticate": "Bearer"}
    )
    if credentials is None or credentials.credentials.startswith(DEMO_TOKEN_PREFIX):
        raise unauthorized

    load_settings()
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "Authentication is not configured.")

    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.get(
                f"{url}/auth/v1/user",
                headers={
                    "apikey": key,
                    "Authorization": f"Bearer {credentials.credentials}",
                },
            )
    except httpx.RequestError:
        raise HTTPException(503, "Authentication service is unavailable.") from None

    if response.status_code in (401, 403):
        raise unauthorized
    if response.status_code != 200:
        raise HTTPException(503, "Authentication service is unavailable.")

    try:
        user = response.json()
    except ValueError:
        raise HTTPException(
            503, "Authentication service returned an invalid response."
        ) from None
    if (
        not isinstance(user, dict)
        or not user.get("id")
        or user.get("role") != "authenticated"
    ):
        raise unauthorized
    metadata = user.get("app_metadata")
    if not isinstance(metadata, dict) or metadata.get("skyops_operator") is not True:
        raise HTTPException(403, "This account needs SkyOps operator access.")
