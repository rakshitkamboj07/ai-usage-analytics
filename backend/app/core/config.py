
from pathlib import Path

import base64
import binascii

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
)



from typing import Literal as _AuthChoice
from pydantic import (
    Field as _AuthField,
    model_validator as _auth_validator,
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

    # Microsoft Entra ID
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

    KEY_VAULT_GRAPH_CLIENT_ID_SECRET_NAME: str = (
        "R-024281-ClientID"
    )

    KEY_VAULT_GRAPH_CLIENT_SECRET_NAME: str = (
        "R-024281-SecretValue"
    )

    KEY_VAULT_GRAPH_TENANT_ID_SECRET_NAME: str = (
        "TenantID"
    )

    # ========================================================
    # GitHub Copilot - Application Configuration
    # ========================================================

    GITHUB_COPILOT_ENABLED: bool = False

    GITHUB_APP_ID: int | None = Field(
        default=None,
        gt=0,
    )

    GITHUB_CLIENT_ID: str | None = Field(
        default=None,
        min_length=1,
        max_length=255,
    )

    GITHUB_INSTALLATION_ID: int | None = Field(
        default=None,
        gt=0,
    )

    GITHUB_PRIVATE_KEY_PATH: Path | None = None

    GITHUB_ORGANIZATION: str | None = None

    GITHUB_ENTERPRISE: str | None = None

    # GitHub API request configuration

    GITHUB_REQUEST_TIMEOUT_SECONDS: int = Field(
        default=30,
        ge=5,
        le=120,
    )

    GITHUB_MAX_RETRIES: int = Field(
        default=3,
        ge=0,
        le=5,
    )

    # Refresh installation token before expiry.

    GITHUB_TOKEN_REFRESH_BUFFER_SECONDS: int = Field(
        default=300,
        ge=60,
        le=600,
    )

    # Synchronization remains disabled until
    # API permissions have been verified.

    GITHUB_SYNC_LIVE_ENABLED: bool = False

    GITHUB_SYNC_SCHEDULED_ENABLED: bool = False

    # ============================================================
    # Microsoft Dataverse - Copilot Studio
    # ============================================================

    DATAVERSE_K_HUB_URL: str | None = None
    DATAVERSE_PREPROD_URL: str | None = None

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

    DEMO_DATA_ENABLED: bool = False

    # =========================================
    # Report Export Configuration
    # =========================================

    REPORT_EXPORT_ENABLED: bool = False

    REPORT_EXPORT_STORAGE_DIR: Path | None = None

    REPORT_EXPORT_ENCRYPTION_KEY: SecretStr | None = None

    REPORT_EXPORT_RETENTION_HOURS: int | None = Field(
        default=None,
        ge=1,
    )

    PRIVACY_REPORT_EXPORT_RETENTION_APPROVED: bool = False

    # =========================================
    # Report Export Configuration Validation
    # =========================================

    @model_validator(mode="after")
    def validate_report_export_configuration(
        self,
    ) -> "Settings":

        directory = self.REPORT_EXPORT_STORAGE_DIR

        if directory is not None:

            if (
                not directory.is_absolute()
                or directory == directory.parent
            ):
                raise ValueError(
                    "Report exports require a dedicated "
                    "absolute storage directory."
                )

            if (
                directory.is_symlink()
                or getattr(
                    directory,
                    "is_junction",
                    lambda: False,
                )()
            ):
                raise ValueError(
                    "Report storage cannot be a link."
                )

        if self.REPORT_EXPORT_ENCRYPTION_KEY is not None:

            self.get_report_export_encryption_key()

        if self.REPORT_EXPORT_ENABLED:

            if not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED:
                raise ValueError(
                    "Report exports require approved "
                    "analytics data release."
                )

            if not self.PRIVACY_REPORT_EXPORT_RETENTION_APPROVED:
                raise ValueError(
                    "Report exports require an approved "
                    "retention policy."
                )

            if directory is None:
                raise ValueError(
                    "Report storage directory is required."
                )

            if self.REPORT_EXPORT_ENCRYPTION_KEY is None:
                raise ValueError(
                    "Report encryption key is required."
                )

            if self.REPORT_EXPORT_RETENTION_HOURS is None:
                raise ValueError(
                    "Report retention duration is required."
                )

        return self

    # =========================================
    # Report Export Encryption Key
    # =========================================

    def get_report_export_encryption_key(
        self,
    ) -> bytes:

        secret = self.REPORT_EXPORT_ENCRYPTION_KEY

        if secret is None:
            raise ValueError(
                "Report encryption key is unavailable."
            )

        try:

            decoded = base64.b64decode(
                secret.get_secret_value(),
                validate=True,
            )

        except (
            ValueError,
            binascii.Error,
        ):

            raise ValueError(
                "Invalid report encryption key encoding."
            ) from None

        if len(decoded) != 32:
            raise ValueError(
                "Report encryption requires a 32-byte key."
            )

        return decoded


    # =========================================
    # General Privacy Controls
    # =========================================

    PRIVACY_MIN_GROUP_SIZE: int = Field(
        default=10,
        ge=10,
    )

    PRIVACY_LIVE_DATA_RELEASE_APPROVED: bool = False

    PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED: bool = False

    # Microsoft Graph D90 Application Summary Controls

    PRIVACY_SUMMARY_APPLICATION_POLICY_APPROVED: bool = False

    PRIVACY_SUMMARY_APPLICATION_PERSISTENCE_APPROVED: bool = False

    PRIVACY_SUMMARY_APPLICATION_RELEASE_APPROVED: bool = False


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

    # =========================================
    # Department License Inventory Controls
    # =========================================

    PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED: bool = False

    PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED: bool = False

    PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED: bool = False

    # =========================================
    # Department Adoption Controls
    # =========================================

    # Separate approval for exact departmental
    # reported-user and active-user aggregates.
    #
    # Covers derived adoption percentages.
    #
    # Does not authorize employee-level records,
    # department prompt totals, application-level
    # activity or unrestricted reader access.
    #
    # Minimum department population and residual
    # population protections remain applicable.
    #
    # Exact counts require an approved retention
    # policy and administrator-only release.
    #
    # These flags do not themselves implement
    # persistence or endpoint authorization.

    PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED: bool = False

    PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED: bool = False

    PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED: bool = False

    # =========================================
    # Synchronization Controls
    # =========================================

    GRAPH_SYNC_LIVE_ENABLED: bool = False
    GRAPH_SYNC_SCHEDULED_ENABLED: bool = False

    GRAPH_SYNC_MAX_DURATION_SECONDS: int = Field(
        default=600,
        ge=30,
        le=3600,
    )

    # =========================================
    # Historical Copilot Analytics Controls
    # =========================================

    PRIVACY_HISTORICAL_PERSISTENCE_APPROVED: bool = False

    PRIVACY_HISTORICAL_RELEASE_APPROVED: bool = False

    PRIVACY_HISTORICAL_RETENTION_APPROVED: bool = False

    GRAPH_HISTORICAL_SYNC_ENABLED: bool = False

    # Explicit approval for exact organization-level
    # historical enabled-user and active-user counts,
    # including small counts and complementary groups.
    #
    # Covers derived adoption rates.
    # Does not authorize employee-level, department-level
    # or application-level activity disclosure.
    #
    # Small-group and cross-date inference risks must
    # be covered by organizational approval.

    PRIVACY_HISTORICAL_EXACT_COUNTS_APPROVED: bool = False

    # =========================================
    # Historical Prompt Analytics Controls
    # =========================================

    PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED: bool = False

    PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED: bool = False

    PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED: bool = False

    # =========================================
    # Historical Application Analytics Controls
    # =========================================

    PRIVACY_HISTORICAL_APPLICATION_PERSISTENCE_APPROVED: bool = False

    PRIVACY_HISTORICAL_APPLICATION_RELEASE_APPROVED: bool = False

    # =========================================
    # Department License Configuration Validation
    # =========================================

    @model_validator(mode="after")
    def validate_department_license_configuration(
        self,
    ) -> "Settings":

        if self.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED:

            if not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED:
                raise ValueError(
                    "Department license policy requires "
                    "general live data approval."
                )

        if self.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Department license persistence requires "
                    "live data and department license "
                    "policy approvals."
                )

        if self.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED,
                self.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Department license release requires "
                    "live data, department license policy "
                    "and persistence approvals."
                )

        return self

    # =========================================
    # Department Adoption Configuration Validation
    # =========================================

    @model_validator(mode="after")
    def validate_department_adoption_configuration(
        self,
    ) -> "Settings":

        if self.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED:

            if not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED:
                raise ValueError(
                    "Department adoption policy requires "
                    "general live data approval."
                )

        if self.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Department adoption persistence requires "
                    "live data and department adoption "
                    "policy approvals."
                )

        if self.PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED,
                self.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Department adoption release requires "
                    "live data, department adoption policy "
                    "and persistence approvals."
                )

        return self

    # =========================================
    # Historical Configuration Validation
    # =========================================

    @model_validator(mode="after")
    def validate_historical_configuration(
        self,
    ) -> "Settings":

        if (
            self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED
            and not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        ):
            raise ValueError(
                "Historical persistence requires "
                "general live data approval."
            )

        if (
            self.PRIVACY_HISTORICAL_RELEASE_APPROVED
            and not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        ):
            raise ValueError(
                "Historical release requires "
                "general live data approval."
            )

        if (
            self.PRIVACY_HISTORICAL_RELEASE_APPROVED
            and not self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED
        ):
            raise ValueError(
                "Historical release requires "
                "historical persistence approval."
            )

        if (
            self.PRIVACY_HISTORICAL_RELEASE_APPROVED
            and not self.PRIVACY_HISTORICAL_RETENTION_APPROVED
        ):
            raise ValueError(
                "Historical release requires "
                "an approved retention policy."
            )

        if self.GRAPH_HISTORICAL_SYNC_ENABLED:

            if not self.GRAPH_SYNC_LIVE_ENABLED:
                raise ValueError(
                    "Historical synchronization requires "
                    "live Graph synchronization."
                )

            if not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED:
                raise ValueError(
                    "Historical synchronization requires "
                    "general live data approval."
                )

            if not self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED:
                raise ValueError(
                    "Historical synchronization requires "
                    "historical persistence approval."
                )

            if not self.PRIVACY_HISTORICAL_RETENTION_APPROVED:
                raise ValueError(
                    "Historical synchronization requires "
                    "an approved retention policy."
                )

        # =====================================
        # Exact Historical Counts Validation
        # =====================================

        if self.PRIVACY_HISTORICAL_EXACT_COUNTS_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
                self.PRIVACY_HISTORICAL_RETENTION_APPROVED,
                self.PRIVACY_HISTORICAL_RELEASE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Exact historical counts require "
                    "live data, historical persistence, "
                    "retention and release approvals."
                )

        # =====================================
        # Historical Prompt Validation
        # =====================================

        if self.PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
                self.PRIVACY_HISTORICAL_RETENTION_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Historical prompt persistence requires "
                    "live data, historical persistence, "
                    "and retention approvals."
                )

        if self.PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED:

            required_controls = (
                self.PRIVACY_HISTORICAL_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Historical prompt release requires "
                    "historical release and prompt "
                    "persistence approvals."
                )

        # =====================================
        # Independent Historical Prompt Validation
        # =====================================

        if self.PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
                self.PRIVACY_HISTORICAL_RETENTION_APPROVED,
                self.PRIVACY_HISTORICAL_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED,
                self.PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Independent historical prompt release "
                    "requires all historical prompt approvals."
                )

        # =====================================
        # Historical Application Validation
        # =====================================

        if self.PRIVACY_HISTORICAL_APPLICATION_PERSISTENCE_APPROVED:

            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
                self.PRIVACY_HISTORICAL_RETENTION_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Historical application persistence "
                    "requires live data, historical "
                    "persistence, and retention approvals."
                )

        if self.PRIVACY_HISTORICAL_APPLICATION_RELEASE_APPROVED:

            required_controls = (
                self.PRIVACY_HISTORICAL_RELEASE_APPROVED,
                self.PRIVACY_HISTORICAL_APPLICATION_PERSISTENCE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Historical application release requires "
                    "historical release and application "
                    "persistence approvals."
                )

        return self



    @model_validator(mode="after")
    def validate_summary_application_configuration(
        self,
    ) -> "Settings":

        if self.PRIVACY_SUMMARY_APPLICATION_POLICY_APPROVED:
            if not self.PRIVACY_LIVE_DATA_RELEASE_APPROVED:
                raise ValueError(
                    "Application summary policy requires "
                    "general live data approval."
                )

        if self.PRIVACY_SUMMARY_APPLICATION_PERSISTENCE_APPROVED:
            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_SUMMARY_APPLICATION_POLICY_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Application summary persistence requires "
                    "live data and summary policy approvals."
                )

        if self.PRIVACY_SUMMARY_APPLICATION_RELEASE_APPROVED:
            required_controls = (
                self.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
                self.PRIVACY_SUMMARY_APPLICATION_POLICY_APPROVED,
                self.PRIVACY_SUMMARY_APPLICATION_PERSISTENCE_APPROVED,
            )

            if not all(required_controls):
                raise ValueError(
                    "Application summary release requires "
                    "live data, summary policy and "
                    "persistence approvals."
                )

        return self


    # ========================================================
    # Authentication Mode Configuration
    # ========================================================

    # Development uses the existing local administrator
    # session token.
    #
    # Production and staging use Azure App Service
    # authentication through Microsoft Entra ID.

    AUTH_MODE: _AuthChoice[
        "local",
        "azure_sso",
    ] = _AuthField(

        default_factory=lambda data: (

            "local"

            if data.get("ENVIRONMENT") == "development"

            else "azure_sso"

        ),

        description=(
            "Authentication provider selected for "
            "the current deployment environment."
        ),

    )


    # ========================================================
    # Microsoft Entra SSO Configuration
    # ========================================================

    # Application registration configured in Azure App Service.
    # This is an application identifier, not a client secret.

    SSO_CLIENT_ID: str | None = None


    # ========================================================
    # Authentication Environment Validation
    # ========================================================

    @_auth_validator(mode="after")
    def validate_deployment_auth(self):

        import os

        from uuid import UUID


        # Detect Azure App Service hosting.

        hosted = any(

            os.getenv(key)

            for key in (

                "WEBSITE_SITE_NAME",

                "WEBSITE_INSTANCE_ID",

                "WEBSITE_HOSTNAME",

            )

        )


        # ----------------------------------------------------
        # Local development authentication
        # ----------------------------------------------------

        if self.ENVIRONMENT == "development":

            if hosted:

                raise ValueError(
                    "Development authentication cannot run "
                    "inside Azure App Service."
                )

            if self.AUTH_MODE != "local":

                raise ValueError(
                    "Development requires local authentication."
                )

            return self


        # ----------------------------------------------------
        # Block local authentication outside development
        # ----------------------------------------------------

        if self.AUTH_MODE != "azure_sso":

            raise ValueError(
                "Local authentication is restricted "
                "to development."
            )


        # ----------------------------------------------------
        # Isolated automated test configuration
        # ----------------------------------------------------

        if (

            self.ENVIRONMENT in ("test", "testing")

            and not hosted

        ):

            return self


        # ----------------------------------------------------
        # Production and staging authentication
        # ----------------------------------------------------

        if self.ENVIRONMENT not in (

            "production",

            "staging",

        ):

            raise ValueError(
                "Unsupported authentication environment."
            )


        # ----------------------------------------------------
        # Validate Microsoft Entra identifiers
        # ----------------------------------------------------

        for key in (

            "AUTH_TENANT_ID",

            "SSO_CLIENT_ID",

        ):

            try:

                value = str(
                    getattr(self, key, "")
                )

                parsed = UUID(value)

                if (

                    not parsed.int

                    or str(parsed) != value.lower()

                ):

                    raise ValueError

            except ValueError:

                raise ValueError(
                    f"{key} must be a valid nonzero GUID."
                ) from None


        # ----------------------------------------------------
        # Require the approved administrator application role
        # ----------------------------------------------------

        if self.AUTH_ADMIN_ROLE != "Analytics.Admin":

            raise ValueError(
                "Azure SSO requires the Analytics.Admin role."
            )

        return self


    # ========================================================
    # Authentication Mode Helpers
    # ========================================================

    @property
    def local_auth_enabled(self) -> bool:

        return (

            self.ENVIRONMENT == "development"

            and self.AUTH_MODE == "local"

        )


    @property
    def azure_sso_enabled(self) -> bool:

        return (

            self.ENVIRONMENT in (

                "production",

                "staging",

            )

            and self.AUTH_MODE == "azure_sso"

        )



settings = Settings()
