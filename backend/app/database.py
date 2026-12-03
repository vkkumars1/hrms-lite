from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config import settings

# SQLite needs this flag because FastAPI may touch the connection from
# different threads. Postgres does not need any extra args.
connect_args = {"check_same_thread": False} if settings.db_url.startswith("sqlite") else {}

# pool_pre_ping checks a connection before using it, so a sleeping
# cloud database does not throw "connection closed" on the first request.
engine = create_engine(settings.db_url, connect_args=connect_args, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# Gives each request its own database session and always closes it after.
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
