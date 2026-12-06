"""Restrict direct access to operations tables."""

from alembic import op

revision = "0003_protect_operations"
down_revision = "0002_flight_timing"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("REVOKE ALL ON SCHEMA skyops FROM PUBLIC")
    op.execute("REVOKE ALL ON ALL TABLES IN SCHEMA skyops FROM PUBLIC")
    op.execute("""
        DO $$
        DECLARE api_role text;
        BEGIN
            FOR api_role IN SELECT rolname::text FROM pg_roles
                WHERE rolname IN ('anon', 'authenticated', 'service_role')
            LOOP
                EXECUTE format('REVOKE ALL ON SCHEMA skyops FROM %I', api_role);
                EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA skyops FROM %I', api_role);
            END LOOP;
        END $$;
    """)


def downgrade():
    # The previous revision granted no access to these roles.
    pass
