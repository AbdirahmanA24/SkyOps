import base64
import hmac
import os
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import TypeAdapter, ValidationError

from app.auth import DEMO_TOKEN_PREFIX, bearer
from app.demo import (
    DemoAction,
    DemoSnapshot,
    DemoState,
    apply_action,
    new_state,
    snapshot,
)
from app.rotation_preview import MAX_PREVIEW_DELAY, RotationPreview, preview_rotation

router = APIRouter(prefix="/demo", tags=["Guest demo"])
MAX_TOKEN_LENGTH = 8192
MAX_ACTION_BYTES = 2048
action_schema = TypeAdapter(DemoAction)
DemoBearer = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


class DemoSession(DemoSnapshot):
    token: str
    expires_at: int
    preview_delay: int | None


def signing_key() -> bytes:
    value = os.environ.get("DEMO_SIGNING_KEY", "").strip()
    if len(value) < 43:
        raise HTTPException(503, "Guest demo is unavailable.")
    return value.encode()


def read_state(
    credentials: HTTPAuthorizationCredentials | None, key: bytes, now: datetime
) -> DemoState:
    invalid = HTTPException(
        401,
        "Demo session is invalid or expired.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    token = credentials.credentials if credentials else ""
    if len(token) > MAX_TOKEN_LENGTH or not token.startswith(DEMO_TOKEN_PREFIX):
        raise invalid
    encoded, separator, signature = token[len(DEMO_TOKEN_PREFIX) :].partition(".")
    if not separator or len(signature) != 64 or not token.isascii():
        raise invalid
    signed = (DEMO_TOKEN_PREFIX + encoded).encode("ascii")
    if not hmac.compare_digest(hmac.digest(key, signed, "sha256").hex(), signature):
        raise invalid
    try:
        state = DemoState.model_validate_json(base64.urlsafe_b64decode(encoded))
    except ValueError:
        raise invalid from None
    if state.expires_at <= int(now.timestamp()):
        raise invalid
    return state


def session_response(state: DemoState, key: bytes, response: Response) -> DemoSession:
    encoded = base64.urlsafe_b64encode(state.model_dump_json().encode()).decode("ascii")
    signed = DEMO_TOKEN_PREFIX + encoded
    token = signed + "." + hmac.digest(key, signed.encode("ascii"), "sha256").hex()
    response.headers["Cache-Control"] = "no-store"
    return DemoSession(
        **snapshot(state).model_dump(),
        token=token,
        expires_at=state.expires_at,
        preview_delay=state.preview_delay,
    )


@router.post("/session", status_code=201)
def start_demo(
    response: Response,
    delay: Annotated[int | None, Query(ge=0, le=MAX_PREVIEW_DELAY)] = None,
) -> DemoSession:
    key = signing_key()
    return session_response(new_state(datetime.now(UTC), delay), key, response)


@router.get("/session")
def resume_demo(response: Response, credentials: DemoBearer) -> DemoSession:
    key = signing_key()
    state = read_state(credentials, key, datetime.now(UTC))
    return session_response(state, key, response)


@router.get("/preview")
def read_preview(
    response: Response,
    delay: Annotated[int, Query(ge=0, le=MAX_PREVIEW_DELAY)] = 60,
) -> RotationPreview:
    signing_key()
    response.headers["Cache-Control"] = "no-store"
    return preview_rotation(delay)


@router.post("/actions")
async def update_demo(
    request: Request, response: Response, credentials: DemoBearer
) -> DemoSession:
    key = signing_key()
    now = datetime.now(UTC)
    state = read_state(credentials, key, now)
    if (
        request.headers.get("content-type", "").split(";")[0].strip().lower()
        != "application/json"
    ):
        raise HTTPException(415, "Send the demo action as JSON.")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_ACTION_BYTES:
            raise HTTPException(413, "Demo action is too large.")
        body.extend(chunk)
    try:
        command = action_schema.validate_json(body)
    except ValidationError as error:
        raise HTTPException(422, error.errors()[0]["msg"]) from None
    apply_action(state, command, now)
    return session_response(state, key, response)
