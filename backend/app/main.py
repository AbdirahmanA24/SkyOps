from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.aircraft import router as aircraft_router
from app.api.disruptions import router as disruptions_router
from app.api.flights import router as flights_router
from app.api.health import router as health_router

app = FastAPI(title="SkyOps API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
app.include_router(health_router)
app.include_router(aircraft_router)
app.include_router(flights_router)
app.include_router(disruptions_router)
