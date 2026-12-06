"""Create the SkyOps operations tables."""

import sqlalchemy as sa
from alembic import op

revision = "0001_operations"
down_revision = None
branch_labels = None
depends_on = None

SCHEMA = "skyops"


def upgrade():
    op.create_table(
        "aircraft",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("registration", sa.String(16), nullable=False, unique=True),
        sa.Column("model", sa.String(100), nullable=False),
        sa.Column("location", sa.String(3), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.CheckConstraint(
            "registration = upper(btrim(registration)) AND length(registration) > 0",
            name="ck_aircraft_registration",
        ),
        sa.CheckConstraint("location ~ '^[A-Z]{3}$'", name="ck_aircraft_location"),
        sa.CheckConstraint(
            "status IN ('Available', 'In flight', 'Scheduled', 'Maintenance')",
            name="ck_aircraft_status",
        ),
        schema=SCHEMA,
    )
    op.create_table(
        "flights",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("number", sa.String(16), nullable=False),
        sa.Column("origin", sa.String(3), nullable=False),
        sa.Column("destination", sa.String(3), nullable=False),
        sa.Column(
            "aircraft_id",
            sa.String(36),
            sa.ForeignKey("skyops.aircraft.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("departure_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("arrival_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.CheckConstraint("arrival_utc > departure_utc", name="ck_flights_times"),
        sa.CheckConstraint(
            "origin ~ '^[A-Z]{3}$' AND destination ~ '^[A-Z]{3}$'",
            name="ck_flights_airports",
        ),
        sa.CheckConstraint(
            "status IN ('Scheduled', 'On time', 'Delayed', 'Cancelled', 'Completed')",
            name="ck_flights_status",
        ),
        schema=SCHEMA,
    )
    op.create_index(
        "ix_flights_aircraft_departure",
        "flights",
        ["aircraft_id", "departure_utc"],
        schema=SCHEMA,
    )
    op.create_index("ix_flights_departure", "flights", ["departure_utc"], schema=SCHEMA)

    op.create_table(
        "disruptions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "flight_id",
            sa.String(36),
            sa.ForeignKey("skyops.flights.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("cause", sa.String(24), nullable=False),
        sa.Column("delay_minutes", sa.Integer(), nullable=False),
        sa.Column("reported_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(8), nullable=False),
        sa.CheckConstraint("delay_minutes > 0", name="ck_disruptions_delay"),
        sa.CheckConstraint(
            "status IN ('Active', 'Resolved')", name="ck_disruptions_status"
        ),
        sa.CheckConstraint(
            "cause IN ('Weather', 'Mechanical issues', 'Crew availability', 'Airport congestion', 'Other')",
            name="ck_disruptions_cause",
        ),
        schema=SCHEMA,
    )
    op.create_index(
        "ix_disruptions_flight", "disruptions", ["flight_id"], schema=SCHEMA
    )
    op.create_index(
        "ix_disruptions_reported", "disruptions", ["reported_utc"], schema=SCHEMA
    )
    op.create_index(
        "uq_disruptions_active_flight",
        "disruptions",
        ["flight_id"],
        unique=True,
        postgresql_where=sa.text("status = 'Active'"),
        schema=SCHEMA,
    )

    for table in ("aircraft", "flights", "disruptions"):
        op.execute(f"ALTER TABLE skyops.{table} ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("disruptions", schema=SCHEMA)
    op.drop_table("flights", schema=SCHEMA)
    op.drop_table("aircraft", schema=SCHEMA)
