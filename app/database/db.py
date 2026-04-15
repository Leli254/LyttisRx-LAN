import os
import sys
import platform
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool, NullPool


def get_app_data_folder():
    """Returns an OS-specific writable directory for the SQLite fallback."""
    app_name = "PharmacyTracker"
    if not getattr(sys, 'frozen', False):
        return os.path.abspath(os.getcwd())

    system = platform.system()
    if system == "Windows":
        base_dir = os.environ.get(
            "LOCALAPPDATA", os.path.expanduser("~\\AppData\\Local"))
    elif system == "Darwin":
        base_dir = os.path.expanduser("~/Library/Application Support")
    else:
        base_dir = os.environ.get(
            "XDG_DATA_HOME", os.path.expanduser("~/.local/share"))
        app_name = app_name.lower().replace(" ", "-")

    target_dir = os.path.join(base_dir, app_name)
    os.makedirs(target_dir, exist_ok=True)
    return target_dir

# --- CONNECTION STRING LOGIC ---


# 1. Priority 1: Check for an environment variable (Postgres/Network Mode)
# This allows the pharmacy to set a system variable to point all PCs to one server.
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL")

# 2. Priority 2: Fallback to local SQLite (Standalone Mode)
if not SQLALCHEMY_DATABASE_URL:
    data_dir = get_app_data_folder()
    db_path = os.path.join(data_dir, "pharmacy_local.db")
    SQLALCHEMY_DATABASE_URL = f"sqlite:///{db_path}"

# --- ENGINE CONFIGURATION ---
is_sqlite = SQLALCHEMY_DATABASE_URL.startswith("sqlite")

if is_sqlite:
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False},
        # StaticPool keeps the connection open in memory for the life of the app
        poolclass=StaticPool
    )
else:
    # PostgreSQL Configuration
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        # NullPool is often used in serverless, but for a persistent Desktop App
        # talking to Postgres, standard pooling or pool_pre_ping is better.
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
