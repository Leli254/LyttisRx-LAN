import os
from pydantic_settings import BaseSettings
from pydantic import SecretStr   # ← add this import
from dotenv import load_dotenv

load_dotenv()


class Settings(BaseSettings):
    # App Settings
    SECRET_KEY: SecretStr = SecretStr(
        os.getenv("SECRET_KEY", "your-secret-key-here-default-for-dev-only")
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Database Settings
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", "sqlite:///./pharmacy_local.db")

    # Environment Detection
    IS_EXE: bool = (
        os.environ.get("PYINSTALLER_PARENT_FOLDER_NAME") is not None
        or hasattr(os, "_MEIPASS")
    )

    def get_db_url(self):
        """Returns the database URL, ensuring it works for the desktop app."""
        return self.DATABASE_URL


settings = Settings()
