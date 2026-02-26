from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool, NullPool
from app.core.config import settings

# Get the URL directly from the config (which reads your .env)
SQLALCHEMY_DATABASE_URL = settings.get_db_url()

# --- INTELLIGENT ENGINE CONFIGURATION ---
# Check if we are using SQLite by looking at the protocol string
is_sqlite = SQLALCHEMY_DATABASE_URL.startswith("sqlite")

if is_sqlite:
    # SQLite settings:
    # 1. check_same_thread=False: Allows FastAPI to access the DB across different threads
    # 2. StaticPool: Keeps the connection alive for the desktop session
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )
else:
    # PostgreSQL settings:
    # Used when you eventually move to a hosted cloud database
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        poolclass=NullPool
    )

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


def get_db():
    """FastAPI dependency for database sessions."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
