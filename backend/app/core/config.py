
from pathlib import Path

from pydantic import Field
from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
)


class Settings(BaseSettings):

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="forbid",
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

    # Database timeout protection
    DB_CONNECT_TIMEOUT_SECONDS: int = Field(
        default=10,
        ge=1,
        le=60,
    )

    DB_STATEMENT_TIMEOUT_SECONDS: int = Field(
        default=30,
        ge=1,
        le=300,
    )

    DB_LOCK_TIMEOUT_SECONDS: int = Field(
        default=5,
        ge=1,
        le=60,
    )

    DB_POOL_TIMEOUT_SECONDS: int = Field(
        default=10,
        ge=1,
        le=60,
    )

    # Security
    SECRET_KEY: str

    # Dashboard authentication - Microsoft Entra ID

    AUTH_TENANT_ID: str | None = None
    AUTH_AUDIENCE: str | None = None
    AUTH_ALLOWED_CLIENT_IDS: str | None = None
    AUTH_REQUIRED_SCOPE: str | None = None
    AUTH_READER_ROLE: str = "Analytics.Reader"
    AUTH_ADMIN_ROLE: str = "Analytics.Admin"


    # Azure Key Vault
    KEY_VAULT_URL: str | None = None
    KEY_VAULT_TENANT_ID: str | None = None
    KEY_VAULT_CLIENT_ID: str | None = None
    KEY_VAULT_CLIENT_SECRET: str | None = None

    # Azure Key Vault secret names
    KEY_VAULT_GRAPH_CLIENT_ID_SECRET_NAME: str = (
        "R-024281-ClientID"
    )

    KEY_VAULT_GRAPH_CLIENT_SECRET_NAME: str = (
        "R-024281-SecretValue"
    )

    KEY_VAULT_GRAPH_TENANT_ID_SECRET_NAME: str = (
        "TenantID"
    )

    # Microsoft Graph
    GRAPH_TENANT_ID: str | None = None
    GRAPH_CLIENT_ID: str | None = None
    GRAPH_CLIENT_SECRET: str | None = None

    GRAPH_BASE_URL: str = (
        "https://graph.microsoft.com/v1.0"
    )

    # Environment and logging
    LOG_LEVEL: str = "INFO"
    ENVIRONMENT: str = "development"

    # Demo data generation — disabled by default
    DEMO_DATA_ENABLED: bool = False

    # Privacy

    PRIVACY_MIN_GROUP_SIZE: int = Field(default=10, ge=10)

    PRIVACY_LIVE_DATA_RELEASE_APPROVED: bool = False

    PRIVACY_MAX_SINGLE_CONTRIBUTOR_PERCENT: int = Field(
        default=50,
        ge=1,
        le=50,
    )

    PRIVACY_MAX_TOP_TWO_CONTRIBUTORS_PERCENT: int = Field(
        default=75,
        ge=1,
        le=75,
    )



    # Synchronization execution controls
    GRAPH_SYNC_LIVE_ENABLED: bool = False
    GRAPH_SYNC_SCHEDULED_ENABLED: bool = False

    # Overall synchronization deadline
    GRAPH_SYNC_MAX_DURATION_SECONDS: int = Field(
        default=600,
        ge=30,
        le=3600,
    )


settings = Settings()
