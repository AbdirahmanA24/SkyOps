from datetime import UTC, datetime
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)
from pydantic.alias_generators import to_camel


def uppercase(value):
    return value.strip().upper() if isinstance(value, str) else value


def to_utc(value: datetime) -> datetime:
    try:
        return value.astimezone(UTC)
    except OverflowError:
        raise ValueError("Timestamp is outside the UTC date range.") from None


Airport = Annotated[
    str, BeforeValidator(uppercase), StringConstraints(pattern=r"^[A-Z]{3}$")
]
AircraftId = Annotated[
    str,
    BeforeValidator(uppercase),
    StringConstraints(min_length=1, max_length=36, pattern=r"^[A-Z0-9-]+$"),
]
Registration = Annotated[
    str, BeforeValidator(uppercase), StringConstraints(min_length=1, max_length=16)
]
FlightNumber = Annotated[
    str, BeforeValidator(uppercase), StringConstraints(min_length=1, max_length=16)
]
UtcDateTime = Annotated[AwareDatetime, AfterValidator(to_utc)]
AircraftStatus = Literal["Available", "In flight", "Scheduled", "Maintenance"]
FlightStatus = Literal["Scheduled", "On time", "Delayed", "Cancelled", "Completed"]
DisruptionStatus = Literal["Active", "Resolved"]
DisruptionCause = Literal[
    "Weather", "Mechanical issues", "Crew availability", "Airport congestion", "Other"
]


class ApiSchema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        validate_by_name=True,
        from_attributes=True,
        extra="forbid",
    )


class AircraftFields(ApiSchema):
    registration: Registration
    model: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    location: Airport
    status: AircraftStatus


class AircraftCreate(AircraftFields):
    id: AircraftId
    turnaround_minutes: Annotated[int, Field(strict=True, ge=0, le=1440)] = 45


class AircraftUpdate(AircraftFields):
    id: AircraftId | None = None
    turnaround_minutes: Annotated[int, Field(strict=True, ge=0, le=1440)] | None = None


class AircraftResponse(AircraftCreate):
    pass


class ScheduleTimes(ApiSchema):
    departure_utc: UtcDateTime
    arrival_utc: UtcDateTime

    @model_validator(mode="after")
    def validate_times(self) -> Self:
        if self.arrival_utc <= self.departure_utc:
            raise ValueError("Arrival must be after departure.")
        return self


class FlightFields(ScheduleTimes):
    number: FlightNumber
    origin: Airport
    destination: Airport
    aircraft_id: AircraftId
    status: FlightStatus


class FlightResponse(FlightFields):
    id: str
    manual_departure_utc: UtcDateTime | None
    manual_arrival_utc: UtcDateTime | None
    adjusted_departure_utc: UtcDateTime | None
    adjusted_arrival_utc: UtcDateTime | None

    @model_validator(mode="after")
    def fill_adjusted_times(self) -> Self:
        self.adjusted_departure_utc = self.adjusted_departure_utc or self.departure_utc
        self.adjusted_arrival_utc = self.adjusted_arrival_utc or self.arrival_utc
        return self


class DisruptionFields(ApiSchema):
    flight_id: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=36)
    ]
    cause: DisruptionCause
    delay_minutes: Annotated[int, Field(strict=True, gt=0, le=2_147_483_647)]


class DisruptionCreate(DisruptionFields):
    status: DisruptionStatus = "Active"


class DisruptionUpdate(DisruptionFields):
    status: DisruptionStatus | None = None


class DisruptionResponse(DisruptionFields):
    id: str
    reported_utc: UtcDateTime
    status: DisruptionStatus


class ConflictResponse(ApiSchema):
    first_flight_id: str
    second_flight_id: str
    kind: Literal["Overlap", "Insufficient turnaround"]


class RotationConflicts(ApiSchema):
    planned: list[ConflictResponse]
    adjusted: list[ConflictResponse]
