"""Track flight timing projections and aircraft turnaround."""

import sqlalchemy as sa
from alembic import op

revision = "0002_flight_timing"
down_revision = "0001_operations"
branch_labels = None
depends_on = None

SCHEMA = "skyops"
TIME_COLUMNS = (
    "manual_departure_utc",
    "manual_arrival_utc",
    "adjusted_departure_utc",
    "adjusted_arrival_utc",
)


def upgrade():
    op.add_column(
        "aircraft",
        sa.Column(
            "turnaround_minutes", sa.Integer(), server_default="45", nullable=False
        ),
        schema=SCHEMA,
    )
    op.create_check_constraint(
        "ck_aircraft_turnaround",
        "aircraft",
        "turnaround_minutes BETWEEN 0 AND 1440",
        schema=SCHEMA,
    )
    for name in TIME_COLUMNS:
        op.add_column(
            "flights", sa.Column(name, sa.DateTime(timezone=True)), schema=SCHEMA
        )
    for prefix in ("manual", "adjusted"):
        op.create_check_constraint(
            f"ck_flights_{prefix}_times",
            "flights",
            f"({prefix}_departure_utc IS NULL AND {prefix}_arrival_utc IS NULL) OR "
            f"({prefix}_departure_utc IS NOT NULL AND {prefix}_arrival_utc IS NOT NULL "
            f"AND {prefix}_arrival_utc > {prefix}_departure_utc)",
            schema=SCHEMA,
        )


def downgrade():
    for prefix in ("manual", "adjusted"):
        op.drop_constraint(f"ck_flights_{prefix}_times", "flights", schema=SCHEMA)
    for name in reversed(TIME_COLUMNS):
        op.drop_column("flights", name, schema=SCHEMA)
    op.drop_constraint("ck_aircraft_turnaround", "aircraft", schema=SCHEMA)
    op.drop_column("aircraft", "turnaround_minutes", schema=SCHEMA)
