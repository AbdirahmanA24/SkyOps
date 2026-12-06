import os
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.aircraft import router as aircraft_router
from app.api.demo import router as demo_router
from app.api.disruptions import router as disruptions_router
from app.api.flights import router as flights_router
from app.api.health import router as health_router
from app.auth import require_operator
from app.database import is_production, load_settings


def allowed_origins(environment: str, configured_origin: str) -> list[str]:
    origin = configured_origin.strip().rstrip("/")
    if origin:
        parsed = urlsplit(origin)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or "*" in parsed.netloc
            or parsed.username is not None
            or parsed.path
            or parsed.query
            or parsed.fragment
        ):
            raise RuntimeError("FRONTEND_ORIGIN must be a single HTTP or HTTPS origin.")

    if environment == "production":
        if not origin.startswith("https://"):
            raise RuntimeError("Production requires an HTTPS FRONTEND_ORIGIN.")
        return [origin]

    origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
    if origin and origin not in origins:
        origins.append(origin)
    return origins


load_settings()
app = FastAPI(title="SkyOps API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(
        "production" if is_production() else "development",
        os.environ.get("FRONTEND_ORIGIN", ""),
    ),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(health_router)
app.include_router(demo_router)
app.include_router(aircraft_router, dependencies=[Depends(require_operator)])
app.include_router(flights_router, dependencies=[Depends(require_operator)])
app.include_router(disruptions_router, dependencies=[Depends(require_operator)])
