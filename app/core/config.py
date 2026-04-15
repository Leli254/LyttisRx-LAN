import os
import sys
import platform
from pydantic_settings import BaseSettings
from pydantic import SecretStr
from dotenv import load_dotenv

# Load .env if it exists in the same folder as the .exe or script
load_dotenv()


class Settings(BaseSettings):
    # --- APP SETTINGS ---
    # Secret Key should ideally be set in an .env file on the pharmacy server
    SECRET_KEY: SecretStr = SecretStr(
        os.getenv("SECRET_KEY", "pharmacy-tracker-dev-secret-0921")
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480  # 8 hours (a full work shift)

    # --- ENVIRONMENT DETECTION ---
    # Check if running as a PyInstaller bundle
    IS_FROZEN: bool = getattr(sys, 'frozen', False)

    # --- DATABASE SETTINGS ---
    # Priority:
    # 1. System Environment Variable (DATABASE_URL)
    # 2. Local SQLite fallback inside OS-specific AppData
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")

    def get_db_url(self) -> str:
        """Dynamically determines the DB URL if no environment variable is set."""
        if self.DATABASE_URL:
            return self.DATABASE_URL

        # If no DATABASE_URL, build the path for a local SQLite file
        app_name = "PharmacyTracker"
        if not self.IS_FROZEN:
            return "sqlite:///./pharmacy_local.db"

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
        return f"sqlite:///{os.path.join(target_dir, 'pharmacy_local.db')}"

    class Config:
        case_sensitive = True


settings = Settings()
