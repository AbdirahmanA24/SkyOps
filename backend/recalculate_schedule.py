from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import DatabaseConfigurationError, get_engine
from app.disruption_engine import lock_schedule, recalculate
from app.models import Aircraft

if __name__ == "__main__":
    try:
        with Session(get_engine()) as db, db.begin():
            lock_schedule(db)
            recalculate(db, set(db.scalars(select(Aircraft.id))))
    except DatabaseConfigurationError as error:
        raise SystemExit(str(error)) from None
    except (SQLAlchemyError, OverflowError) as error:
        cause = getattr(error, "orig", error)
        raise SystemExit(
            f"Recalculation failed ({type(cause).__name__}, SQLSTATE {getattr(cause, 'sqlstate', None)})."
        ) from None
    print("Flight schedule projections refreshed.")
