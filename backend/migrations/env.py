import sqlalchemy as sa
from alembic import context

from app.database import get_engine
from app.models import Base


def include_name(name, type_, parent_names):
    return type_ != "schema" or name == "skyops"


options = {
    "target_metadata": Base.metadata,
    "version_table_schema": "skyops",
    "include_schemas": True,
    "include_name": include_name,
}

if context.is_offline_mode():
    context.configure(dialect_name="postgresql", literal_binds=True, **options)
    with context.begin_transaction():
        context.execute("CREATE SCHEMA IF NOT EXISTS skyops")
        context.run_migrations()
else:
    try:
        with get_engine().begin() as connection:
            connection.execute(sa.schema.CreateSchema("skyops", if_not_exists=True))
            context.configure(connection=connection, **options)
            context.run_migrations()
    except sa.exc.SQLAlchemyError as error:
        cause = getattr(error, "orig", error)
        raise SystemExit(
            f"Migration failed ({type(cause).__name__}, SQLSTATE {getattr(cause, 'sqlstate', None)})."
        ) from None
