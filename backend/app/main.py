import os

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.aircraft import router as aircraft_router
from app.api.disruptions import router as disruptions_router
from app.api.flights import router as flights_router
from app.api.health import router as health_router
from app.auth import require_operator
from app.database import load_settings

load_settings()
origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
if origin := os.environ.get("FRONTEND_ORIGIN"):
    origins.append(origin)

app = FastAPI(title="SkyOps API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(health_router)
app.include_router(aircraft_router, dependencies=[Depends(require_operator)])
app.include_router(flights_router, dependencies=[Depends(require_operator)])
app.include_router(disruptions_router, dependencies=[Depends(require_operator)])
