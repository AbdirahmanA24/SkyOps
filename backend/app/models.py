from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    MetaData,
    String,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    metadata = MetaData(schema="skyops")


class Aircraft(Base):
    __tablename__ = "aircraft"
    __table_args__ = (
        CheckConstraint(
            "turnaround_minutes BETWEEN 0 AND 1440", name="ck_aircraft_turnaround"
        ),
        CheckConstraint(
            "registration = upper(btrim(registration)) AND length(registration) > 0",
            name="ck_aircraft_registration",
        ),
        CheckConstraint("location ~ '^[A-Z]{3}$'", name="ck_aircraft_location"),
        CheckConstraint(
            "status IN ('Available', 'In flight', 'Scheduled', 'Maintenance')",
            name="ck_aircraft_status",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    registration: Mapped[str] = mapped_column(String(16), unique=True)
    model: Mapped[str] = mapped_column(String(100))
    location: Mapped[str] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(16))
    turnaround_minutes: Mapped[int] = mapped_column(server_default="45")
    flights: Mapped[list["Flight"]] = relationship(
        back_populates="aircraft", passive_deletes="all"
    )


class Flight(Base):
    __tablename__ = "flights"
    __table_args__ = (
        *(
            CheckConstraint(
                f"({prefix}_departure_utc IS NULL AND {prefix}_arrival_utc IS NULL) OR "
                f"({prefix}_departure_utc IS NOT NULL AND {prefix}_arrival_utc IS NOT NULL "
                f"AND {prefix}_arrival_utc > {prefix}_departure_utc)",
                name=f"ck_flights_{prefix}_times",
            )
            for prefix in ("manual", "adjusted")
        ),
        CheckConstraint("arrival_utc > departure_utc", name="ck_flights_times"),
        CheckConstraint(
            "origin ~ '^[A-Z]{3}$' AND destination ~ '^[A-Z]{3}$'",
            name="ck_flights_airports",
        ),
        CheckConstraint(
            "status IN ('Scheduled', 'On time', 'Delayed', 'Cancelled', 'Completed')",
            name="ck_flights_status",
        ),
        Index("ix_flights_aircraft_departure", "aircraft_id", "departure_utc"),
        Index("ix_flights_departure", "departure_utc"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    number: Mapped[str] = mapped_column(String(16))
    origin: Mapped[str] = mapped_column(String(3))
    destination: Mapped[str] = mapped_column(String(3))
    aircraft_id: Mapped[str] = mapped_column(
        ForeignKey("skyops.aircraft.id", ondelete="RESTRICT")
    )
    departure_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    arrival_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    manual_departure_utc: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    manual_arrival_utc: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    adjusted_departure_utc: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    adjusted_arrival_utc: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    status: Mapped[str] = mapped_column(String(16))
    aircraft: Mapped[Aircraft] = relationship(back_populates="flights")
    disruptions: Mapped[list["Disruption"]] = relationship(
        back_populates="flight", passive_deletes="all"
    )


class Disruption(Base):
    __tablename__ = "disruptions"
    __table_args__ = (
        CheckConstraint("delay_minutes > 0", name="ck_disruptions_delay"),
        CheckConstraint(
            "status IN ('Active', 'Resolved')", name="ck_disruptions_status"
        ),
        CheckConstraint(
            "cause IN ('Weather', 'Mechanical issues', 'Crew availability', 'Airport congestion', 'Other')",
            name="ck_disruptions_cause",
        ),
        Index("ix_disruptions_flight", "flight_id"),
        Index("ix_disruptions_reported", "reported_utc"),
        Index(
            "uq_disruptions_active_flight",
            "flight_id",
            unique=True,
            postgresql_where=text("status = 'Active'"),
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    flight_id: Mapped[str] = mapped_column(
        ForeignKey("skyops.flights.id", ondelete="CASCADE")
    )
    cause: Mapped[str] = mapped_column(String(24))
    delay_minutes: Mapped[int]
    reported_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(8))
    flight: Mapped[Flight] = relationship(back_populates="disruptions")
