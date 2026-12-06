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


class AircraftUpdate(AircraftFields):
    id: AircraftId | None = None


class AircraftResponse(AircraftCreate):
    pass


class FlightFields(ApiSchema):
    number: FlightNumber
    origin: Airport
    destination: Airport
    aircraft_id: AircraftId
    departure_utc: UtcDateTime
    arrival_utc: UtcDateTime
    status: FlightStatus

    @model_validator(mode="after")
    def validate_times(self) -> Self:
        if self.arrival_utc <= self.departure_utc:
            raise ValueError("Arrival must be after departure.")
        return self


class FlightResponse(FlightFields):
    id: str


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
