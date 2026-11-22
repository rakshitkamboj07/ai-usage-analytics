from pathlib import Path

from pydantic_settings import BaseSettings
from pydantic_settings import SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
    )

    # Application
    APP_NAME: str = "AI Usage Analytics"
    CORS_ALLOWED_ORIGINS: str = "http://localhost:5173"

    # Database
    DB_HOST: str
    DB_PORT: int
    DB_USER: str
    DB_PASSWORD: str
    DB_NAME: str

    # Security
    SECRET_KEY: str


    # Dashboard authentication - Microsoft Entra ID
    AUTH_TENANT_ID: str | None = None
    AUTH_AUDIENCE: str | None = None

    AUTH_ALLOWED_CLIENT_IDS: str | None = None

    AUTH_READER_ROLE: str = "Analytics.Reader"
    AUTH_ADMIN_ROLE: str = "Analytics.Admin"


    # Microsoft Graph
    GRAPH_TENANT_ID: str | None = None
    GRAPH_CLIENT_ID: str | None = None
    GRAPH_CLIENT_SECRET: str | None = None

    GRAPH_BASE_URL: str = "https://graph.microsoft.com/v1.0"

    # Future Settings
    LOG_LEVEL: str = "INFO"
    ENVIRONMENT: str = "development"


settings = Settings()