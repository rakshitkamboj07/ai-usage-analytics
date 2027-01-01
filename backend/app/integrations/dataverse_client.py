"""
AI Usage Pulse
Microsoft Dataverse Integration Client

Supported environments:
    K-HUB-ENV
    PREPROD-COPILOT

Supported resources:
    bots
    botcomponents
    conversationtranscripts

Authentication:
    Existing Azure Key Vault credentials.
    Environment-specific Dataverse access tokens.

Access:
    Read-only HTTP GET operations.
"""

from __future__ import annotations

import os
import random
import re
import time

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Iterator, Sequence
from urllib.parse import urlsplit

import requests

from azure.core.exceptions import AzureError
from azure.identity import ClientSecretCredential
from azure.keyvault.secrets import SecretClient

from app.core.config import settings


# ============================================================
# SECTION 01 - Constants
# ============================================================

API_VERSION = "v9.2"

API_PREFIX = f"/api/data/{API_VERSION}"

DEFAULT_PAGE_SIZE = 1000

MAX_PAGE_SIZE = 5000

DEFAULT_MAX_PAGES = 1000

DEFAULT_CONNECT_TIMEOUT = 10

DEFAULT_READ_TIMEOUT = 90

DEFAULT_MAX_RETRIES = 3

MAX_RETRY_DELAY_SECONDS = 120

SUPPORTED_ENTITIES = frozenset(
    {
        "bots",
        "botcomponents",
        "conversationtranscripts",
    }
)

ENVIRONMENT_VARIABLES = {
    "K-HUB-ENV": "DATAVERSE_K_HUB_URL",
    "PREPROD-COPILOT": "DATAVERSE_PREPROD_URL",
}

RETRYABLE_STATUS_CODES = frozenset(
    {
        408,
        429,
        500,
        502,
        503,
        504,
    }
)

FIELD_PATTERN = re.compile(
    r"^[A-Za-z_][A-Za-z0-9_]*$"
)

DATAVERSE_HOST_PATTERN = re.compile(
    r"^[a-z0-9][a-z0-9-]*"
    r"(?:\.api)?"
    r"\.crm[0-9]*\.dynamics\.com$",
    re.IGNORECASE,
)


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class DataverseError(RuntimeError):
    """Base Dataverse integration exception."""


class DataverseConfigurationError(DataverseError):
    """Invalid or missing configuration."""


class DataverseAuthenticationError(DataverseError):
    """Dataverse authentication failed."""


class DataverseAuthorizationError(DataverseError):
    """Application does not have required access."""


class DataverseResponseError(DataverseError):
    """Dataverse returned an invalid response."""


class DataverseRateLimitError(DataverseError):
    """Dataverse request was throttled."""


class DataversePaginationError(DataverseError):
    """Dataverse pagination validation failed."""


# ============================================================
# SECTION 03 - Environment Configuration
# ============================================================

@dataclass(frozen=True, slots=True)
class DataverseEnvironment:

    name: str

    base_url: str

    @property
    def api_url(self) -> str:

        return f"{self.base_url}{API_PREFIX}"

    @property
    def token_scope(self) -> str:

        return f"{self.base_url}/.default"


@dataclass(frozen=True, slots=True)
class DataverseConnectionStatus:

    environment: str

    agents_accessible: bool

    components_accessible: bool

    transcripts_accessible: bool


# ============================================================
# SECTION 04 - URL Validation
# ============================================================

def _validate_environment_url(
    value: str,
) -> str:

    if not isinstance(value, str):

        raise DataverseConfigurationError(
            "Dataverse environment URL is missing."
        )

    value = value.strip().rstrip("/")

    if not value:

        raise DataverseConfigurationError(
            "Dataverse environment URL is empty."
        )

    if any(
        character.isspace()
        for character in value
    ):

        raise DataverseConfigurationError(
            "Invalid whitespace in Dataverse URL."
        )

    try:

        parsed = urlsplit(value)

        port = parsed.port

    except ValueError:

        raise DataverseConfigurationError(
            "Invalid Dataverse environment URL."
        ) from None

    hostname = parsed.hostname

    if (
        parsed.scheme != "https"
        or not hostname
        or parsed.username is not None
        or parsed.password is not None
        or port not in (None, 443)
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
        or "\\" in value
    ):

        raise DataverseConfigurationError(
            "Dataverse requires a valid HTTPS organization URL."
        )

    if not DATAVERSE_HOST_PATTERN.fullmatch(
        hostname
    ):

        raise DataverseConfigurationError(
            "Unsupported Dataverse organization hostname."
        )

    return f"https://{hostname.lower()}"


def get_dataverse_environment(
    environment: str,
) -> DataverseEnvironment:

    if not isinstance(environment, str):

        raise DataverseConfigurationError(
            "A Dataverse environment is required."
        )

    name = environment.strip().upper()

    variable = ENVIRONMENT_VARIABLES.get(name)

    if variable is None:

        raise DataverseConfigurationError(
            "Unsupported Dataverse environment."
        )

    value = os.getenv(variable)

    if not value:

        value = getattr(
            settings,
            variable,
            None,
        )

    if not value:

        raise DataverseConfigurationError(
            f"Missing environment configuration: {variable}"
        )

    return DataverseEnvironment(
        name=name,
        base_url=_validate_environment_url(value),
    )


def get_supported_environments() -> tuple[str, ...]:

    return tuple(
        ENVIRONMENT_VARIABLES.keys()
    )


# ============================================================
# SECTION 05 - Existing Azure Key Vault Integration
# ============================================================

def _required_setting(
    name: str,
) -> str:

    value = getattr(
        settings,
        name,
        None,
    )

    if hasattr(value, "get_secret_value"):

        value = value.get_secret_value()

    if (
        not isinstance(value, str)
        or not value.strip()
    ):

        raise DataverseConfigurationError(
            f"Missing required configuration: {name}"
        )

    return value


def _load_application_credential() -> ClientSecretCredential:

    vault_tenant = _required_setting(
        "KEY_VAULT_TENANT_ID"
    )

    vault_client = _required_setting(
        "KEY_VAULT_CLIENT_ID"
    )

    vault_secret = _required_setting(
        "KEY_VAULT_CLIENT_SECRET"
    )

    vault_url = _required_setting(
        "KEY_VAULT_URL"
    )

    graph_tenant_name = _required_setting(
        "KEY_VAULT_GRAPH_TENANT_ID_SECRET_NAME"
    )

    graph_client_name = _required_setting(
        "KEY_VAULT_GRAPH_CLIENT_ID_SECRET_NAME"
    )

    graph_secret_name = _required_setting(
        "KEY_VAULT_GRAPH_CLIENT_SECRET_NAME"
    )

    try:

        with ClientSecretCredential(
            tenant_id=vault_tenant,
            client_id=vault_client,
            client_secret=vault_secret,
        ) as vault_credential:

            with SecretClient(
                vault_url=vault_url,
                credential=vault_credential,
            ) as vault:

                tenant_id = vault.get_secret(
                    graph_tenant_name
                ).value

                client_id = vault.get_secret(
                    graph_client_name
                ).value

                client_secret = vault.get_secret(
                    graph_secret_name
                ).value

    except AzureError:

        raise DataverseAuthenticationError(
            "Unable to retrieve application credentials "
            "from Azure Key Vault."
        ) from None

    if not all(
        isinstance(value, str)
        and value.strip()
        for value in (
            tenant_id,
            client_id,
            client_secret,
        )
    ):

        raise DataverseConfigurationError(
            "Application credentials are incomplete."
        )

    try:

        return ClientSecretCredential(
            tenant_id=tenant_id,
            client_id=client_id,
            client_secret=client_secret,
        )

    except (AzureError, ValueError):

        raise DataverseAuthenticationError(
            "Unable to initialize application authentication."
        ) from None


# ============================================================
# SECTION 06 - Query Validation
# ============================================================

def _validate_fields(
    fields: Sequence[str] | None,
) -> str | None:

    if fields is None:
        return None

    if isinstance(fields, (str, bytes)):

        raise ValueError(
            "Fields must be a sequence of field names."
        )

    if not fields:

        raise ValueError(
            "At least one field is required."
        )

    if len(fields) > 150:

        raise ValueError(
            "Too many selected Dataverse fields."
        )

    validated: list[str] = []

    for field in fields:

        if (
            not isinstance(field, str)
            or not FIELD_PATTERN.fullmatch(field)
        ):

            raise ValueError(
                "Invalid Dataverse field name."
            )

        if field not in validated:

            validated.append(field)

    return ",".join(validated)


def _validate_entity(
    entity: str,
) -> str:

    if (
        not isinstance(entity, str)
        or entity not in SUPPORTED_ENTITIES
    ):

        raise ValueError(
            "Unsupported Dataverse entity."
        )

    return entity


def _format_datetime(
    value: datetime,
) -> str:

    if not isinstance(value, datetime):

        raise ValueError(
            "A datetime value is required."
        )

    if (
        value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise ValueError(
            "Timezone-aware datetime is required."
        )

    return (
        value.astimezone(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z")
    )


# ============================================================
# SECTION 07 - Dataverse Client Initialization
# ============================================================

class DataverseClient:

    """
    Read-only Microsoft Dataverse client.

    A client instance is scoped to one environment.
    """

    def __init__(
        self,
        environment: str,
        *,
        page_size: int = DEFAULT_PAGE_SIZE,
        max_pages: int = DEFAULT_MAX_PAGES,
        max_retries: int = DEFAULT_MAX_RETRIES,
    ) -> None:

        if (
            type(page_size) is not int
            or not 1 <= page_size <= MAX_PAGE_SIZE
        ):

            raise ValueError(
                "Invalid Dataverse page size."
            )

        if (
            type(max_pages) is not int
            or not 1 <= max_pages <= 10000
        ):

            raise ValueError(
                "Invalid Dataverse maximum page count."
            )

        if (
            type(max_retries) is not int
            or not 0 <= max_retries <= 5
        ):

            raise ValueError(
                "Invalid Dataverse retry count."
            )

        self._environment = get_dataverse_environment(
            environment
        )

        self._page_size = page_size

        self._max_pages = max_pages

        self._max_retries = max_retries

        self._credential: ClientSecretCredential | None = None

        self._session = requests.Session()

        self._closed = False


    # ========================================================
    # SECTION 08 - Context Manager
    # ========================================================

    def __enter__(self) -> DataverseClient:

        self._ensure_open()

        return self

    def __exit__(
        self,
        exc_type,
        exc_value,
        traceback,
    ) -> None:

        self.close()

    def close(self) -> None:

        if self._closed:
            return

        self._session.close()

        if self._credential is not None:

            self._credential.close()

            self._credential = None

        self._closed = True

    def _ensure_open(self) -> None:

        if self._closed:

            raise DataverseError(
                "Dataverse client has already been closed."
            )

    @property
    def environment(self) -> str:

        return self._environment.name

    @property
    def base_url(self) -> str:

        return self._environment.base_url

    @property
    def api_url(self) -> str:

        return self._environment.api_url


    # ========================================================
    # SECTION 09 - Environment-Specific Authentication
    # ========================================================

    def _get_access_token(self) -> str:

        self._ensure_open()

        if self._credential is None:

            self._credential = (
                _load_application_credential()
            )

        try:

            access_token = self._credential.get_token(
                self._environment.token_scope
            )

        except AzureError:

            raise DataverseAuthenticationError(
                "Unable to obtain an environment-specific "
                "Dataverse access token."
            ) from None

        if (
            not access_token.token
            or access_token.expires_on <= time.time()
        ):

            raise DataverseAuthenticationError(
                "Invalid Dataverse access token."
            )

        return access_token.token


    # ========================================================
    # SECTION 10 - Entity URL Construction
    # ========================================================

    def _entity_url(
        self,
        entity: str,
    ) -> str:

        entity = _validate_entity(entity)

        return f"{self.api_url}/{entity}"


    # ========================================================
    # SECTION 11 - Pagination URL Protection
    # ========================================================

    def _validate_next_link(
        self,
        next_link: str,
        entity: str,
    ) -> str:

        if (
            not isinstance(next_link, str)
            or not next_link
        ):

            raise DataversePaginationError(
                "Invalid Dataverse pagination URL."
            )

        if (
            "\\" in next_link
            or any(
                character.isspace()
                for character in next_link
            )
        ):

            raise DataversePaginationError(
                "Invalid Dataverse pagination characters."
            )

        try:

            parsed = urlsplit(next_link)

            expected = urlsplit(
                self._entity_url(entity)
            )

            port = parsed.port

        except ValueError:

            raise DataversePaginationError(
                "Malformed Dataverse pagination URL."
            ) from None

        if (
            parsed.scheme != "https"
            or parsed.hostname != expected.hostname
            or port not in (None, 443)
            or parsed.username is not None
            or parsed.password is not None
            or parsed.fragment
            or parsed.path != expected.path
            or not parsed.query
        ):

            raise DataversePaginationError(
                "Unexpected Dataverse pagination destination."
            )

        return next_link


    # ========================================================
    # SECTION 12 - Retry Management
    # ========================================================

    @staticmethod
    def _retry_delay(
        response: requests.Response | None,
        attempt: int,
    ) -> float:

        if response is not None:

            retry_after = response.headers.get(
                "Retry-After"
            )

            if retry_after:

                try:

                    delay = int(retry_after)

                    if delay > MAX_RETRY_DELAY_SECONDS:

                        raise DataverseRateLimitError(
                            "Dataverse requested a longer "
                            "retry interval."
                        )

                    if delay >= 0:

                        return float(delay)

                except ValueError:
                    pass

        return min(
            (2 ** attempt) + random.uniform(0, 1),
            MAX_RETRY_DELAY_SECONDS,
        )


    # ========================================================
    # SECTION 13 - Read-Only HTTP Request
    # ========================================================

    def _request(
        self,
        entity: str,
        *,
        params: dict[str, str] | None = None,
        next_link: str | None = None,
    ) -> dict[str, Any]:

        self._ensure_open()

        entity = _validate_entity(entity)

        if next_link is not None:

            if params is not None:

                raise DataversePaginationError(
                    "Pagination URLs cannot have "
                    "additional query parameters."
                )

            url = self._validate_next_link(
                next_link,
                entity,
            )

        else:

            url = self._entity_url(entity)

        for attempt in range(
            self._max_retries + 1
        ):

            token = self._get_access_token()

            headers = {
                "Authorization": f"Bearer {token}",
                "Accept": "application/json",
                "OData-Version": "4.0",
                "OData-MaxVersion": "4.0",
                "Prefer": (
                    f"odata.maxpagesize={self._page_size}"
                ),
            }

            try:

                response = self._session.get(
                    url,
                    headers=headers,
                    params=params,
                    timeout=(
                        DEFAULT_CONNECT_TIMEOUT,
                        DEFAULT_READ_TIMEOUT,
                    ),
                    allow_redirects=False,
                )

            except (
                requests.Timeout,
                requests.ConnectionError,
            ):

                if attempt >= self._max_retries:

                    raise DataverseResponseError(
                        "Dataverse connection failed."
                    ) from None

                time.sleep(
                    self._retry_delay(
                        None,
                        attempt,
                    )
                )

                continue

            except requests.RequestException:

                raise DataverseResponseError(
                    "Dataverse request failed."
                ) from None

            with response:

                status = response.status_code

                if status == 401:

                    raise DataverseAuthenticationError(
                        "Dataverse authentication was rejected."
                    )

                if status == 403:

                    raise DataverseAuthorizationError(
                        "Dataverse read access was denied."
                    )

                if status in RETRYABLE_STATUS_CODES:

                    if attempt >= self._max_retries:

                        if status == 429:

                            raise DataverseRateLimitError(
                                "Dataverse rate limit exceeded."
                            )

                        raise DataverseResponseError(
                            f"Dataverse service unavailable. "
                            f"HTTP {status}."
                        )

                    delay = self._retry_delay(
                        response,
                        attempt,
                    )

                    time.sleep(delay)

                    continue

                if status != 200:

                    raise DataverseResponseError(
                        f"Dataverse request returned "
                        f"HTTP {status}."
                    )

                content_type = response.headers.get(
                    "Content-Type",
                    "",
                ).lower()

                if "application/json" not in content_type:

                    raise DataverseResponseError(
                        "Unexpected Dataverse content type."
                    )

                try:

                    payload = response.json()

                except ValueError:

                    raise DataverseResponseError(
                        "Invalid Dataverse JSON response."
                    ) from None

                if not isinstance(payload, dict):

                    raise DataverseResponseError(
                        "Invalid Dataverse response structure."
                    )

                records = payload.get("value")

                if not isinstance(records, list):

                    raise DataverseResponseError(
                        "Dataverse record collection is missing."
                    )

                if not all(
                    isinstance(record, dict)
                    for record in records
                ):

                    raise DataverseResponseError(
                        "Invalid Dataverse record structure."
                    )

                return payload

        raise DataverseResponseError(
            "Dataverse request could not be completed."
        )


    # ========================================================
    # SECTION 14 - Automatic Pagination
    # ========================================================

    def _iterate_records(
        self,
        entity: str,
        *,
        fields: Sequence[str] | None = None,
        filter_expression: str | None = None,
        limit: int | None = None,
    ) -> Iterator[dict[str, Any]]:

        self._ensure_open()

        entity = _validate_entity(entity)

        if limit is not None:

            if (
                type(limit) is not int
                or limit < 1
            ):

                raise ValueError(
                    "Record limit must be a positive integer."
                )

        params: dict[str, str] = {}

        selected_fields = _validate_fields(
            fields
        )

        if selected_fields:

            params["$select"] = selected_fields

        if filter_expression:

            params["$filter"] = filter_expression

        next_link: str | None = None

        visited_links: set[str] = set()

        retrieved = 0

        for _ in range(self._max_pages):

            if next_link is None:

                payload = self._request(
                    entity,
                    params=params or None,
                )

            else:

                payload = self._request(
                    entity,
                    next_link=next_link,
                )

            for record in payload["value"]:

                yield record

                retrieved += 1

                if (
                    limit is not None
                    and retrieved >= limit
                ):

                    return

            raw_next_link = payload.get(
                "@odata.nextLink"
            )

            if raw_next_link is None:

                return

            next_link = self._validate_next_link(
                raw_next_link,
                entity,
            )

            if next_link in visited_links:

                raise DataversePaginationError(
                    "Repeated Dataverse pagination URL."
                )

            visited_links.add(next_link)

        raise DataversePaginationError(
            "Maximum Dataverse page count exceeded."
        )


    # ========================================================
    # SECTION 15 - Agent Inventory
    # ========================================================

    def iter_agents(
        self,
        *,
        fields: Sequence[str] | None = None,
        limit: int | None = None,
    ) -> Iterator[dict[str, Any]]:

        return self._iterate_records(
            "bots",
            fields=fields,
            limit=limit,
        )

    def get_agents(
        self,
        *,
        fields: Sequence[str] | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:

        return list(
            self.iter_agents(
                fields=fields,
                limit=limit,
            )
        )


    # ========================================================
    # SECTION 16 - Agent Components and Topics
    # ========================================================

    def iter_bot_components(
        self,
        *,
        fields: Sequence[str] | None = None,
        limit: int | None = None,
    ) -> Iterator[dict[str, Any]]:

        return self._iterate_records(
            "botcomponents",
            fields=fields,
            limit=limit,
        )

    def get_bot_components(
        self,
        *,
        fields: Sequence[str] | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:

        return list(
            self.iter_bot_components(
                fields=fields,
                limit=limit,
            )
        )


    # ========================================================
    # SECTION 17 - Conversation Transcripts
    # ========================================================

    def iter_conversation_transcripts(
        self,
        *,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        fields: Sequence[str] | None = None,
        limit: int | None = None,
    ) -> Iterator[dict[str, Any]]:

        expressions: list[str] = []

        if start_date is not None:

            start_value = _format_datetime(
                start_date
            )

            expressions.append(
                f"createdon ge {start_value}"
            )

        if end_date is not None:

            end_value = _format_datetime(
                end_date
            )

            expressions.append(
                f"createdon lt {end_value}"
            )

        if (
            start_date is not None
            and end_date is not None
            and start_date >= end_date
        ):

            raise ValueError(
                "Start date must precede end date."
            )

        filter_expression = (
            " and ".join(expressions)
            if expressions
            else None
        )

        return self._iterate_records(
            "conversationtranscripts",
            fields=fields,
            filter_expression=filter_expression,
            limit=limit,
        )

    def get_conversation_transcripts(
        self,
        *,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        fields: Sequence[str] | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:

        return list(
            self.iter_conversation_transcripts(
                start_date=start_date,
                end_date=end_date,
                fields=fields,
                limit=limit,
            )
        )


    # ========================================================
    # SECTION 18 - Connection Verification
    # ========================================================

    def check_connection(
        self,
    ) -> DataverseConnectionStatus:

        self.get_agents(
            fields=("botid",),
            limit=1,
        )

        self.get_bot_components(
            fields=("botcomponentid",),
            limit=1,
        )

        self.get_conversation_transcripts(
            fields=("conversationtranscriptid",),
            limit=1,
        )

        return DataverseConnectionStatus(
            environment=self.environment,
            agents_accessible=True,
            components_accessible=True,
            transcripts_accessible=True,
        )