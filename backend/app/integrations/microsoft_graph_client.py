
import csv
import http.client
import json
import math
import random
import ssl
import time

from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from io import StringIO
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import (
    HTTPRedirectHandler,
    Request,
    build_opener,
)

from app.integrations.key_vault_client import (
    get_graph_credentials,
)


_GRAPH_BASE_URL = "https://graph.microsoft.com/v1.0"

_REQUEST_TIMEOUT_SECONDS = 30
_TOKEN_REFRESH_BUFFER_SECONDS = 60

_MAX_REQUEST_ATTEMPTS = 4
_MAX_RETRY_DELAY_SECONDS = 120
_INITIAL_RETRY_DELAY_SECONDS = 1

_MAX_TOKEN_RESPONSE_BYTES = 1024 * 1024
_MAX_JSON_RESPONSE_BYTES = 16 * 1024 * 1024
_MAX_CSV_RESPONSE_BYTES = 64 * 1024 * 1024

_MAX_COLLECTION_PAGES = 1000
_MAX_COLLECTION_RECORDS = 100_000
_MAX_REPORT_RECORDS = 100_000
_MAX_COLLECTION_BYTES = 128 * 1024 * 1024

_RETRYABLE_STATUS_CODES = frozenset({
    429,
    500,
    502,
    503,
    504,
})

_REDIRECT_STATUS_CODES = frozenset({
    301,
    302,
    303,
    307,
    308,
})

_ALLOWED_REPORT_DOWNLOAD_HOSTS = frozenset({
    "reports.office.com",
    "reportssea.office.com",
})

_COPILOT_PERIODS = frozenset({
    "D7",
    "D28",
    "D90",
    "D180",
    "ALL",
})

_TEAMS_PERIODS = frozenset({
    "D7",
    "D30",
    "D90",
    "D180",
    "ALL",
})


class GraphConfigurationError(ValueError):
    pass


class GraphResponseError(RuntimeError):
    pass


class _NoRedirectHandler(HTTPRedirectHandler):

    def redirect_request(
        self,
        req: Request,
        fp: Any,
        code: int,
        msg: str,
        headers: Any,
        newurl: str,
    ) -> None:

        return None


class MicrosoftGraphClient:

    def __init__(
        self,
        tenant_id: str | None = None,
        client_id: str | None = None,
        client_secret: str | None = None,
    ):

        supplied = (
            tenant_id,
            client_id,
            client_secret,
        )

        if all(value is None for value in supplied):

            credentials = get_graph_credentials()

            tenant_id = credentials.tenant_id
            client_id = credentials.client_id
            client_secret = credentials.client_secret

        if not all(
            isinstance(value, str) and value.strip()
            for value in (
                tenant_id,
                client_id,
                client_secret,
            )
        ):

            raise GraphConfigurationError(
                "Microsoft Graph credentials are incomplete."
            )

        self._tenant_id = tenant_id
        self._client_id = client_id
        self._client_secret = client_secret

        self._access_token: str | None = None
        self._token_expires_at: float = 0.0

        self._graph_opener = build_opener(
            _NoRedirectHandler()
        )

    # ========================================================
    # Public Graph operations
    # ========================================================

    def get_copilot_usage_report(
        self,
        period: str = "D90",
    ) -> list[dict[str, str]]:

        if period not in _COPILOT_PERIODS:

            raise ValueError(
                "Unsupported Copilot report period."
            )

        endpoint = (
            "/copilot/reports/"
            "getMicrosoft365CopilotUsageUserDetail"
            f"(period='{period}',version='v2')"
        )

        return self._get_report_csv(endpoint)

    def get_copilot_usage_summary(
        self,
        period: str = "D90",
    ) -> list[dict[str, str]]:

        """Retrieve organization-level Copilot user counts."""

        if period != "D90":
            raise ValueError(
                "Unsupported Copilot summary report period."
            )

        endpoint = (
            "/copilot/reports/"
            "getMicrosoft365CopilotUserCountSummary"
            f"(period='{period}',version='v2')"
        )

        return self._get_report_csv(endpoint)

    def get_teams_user_activity_report(
        self,
        period: str = "D90",
    ) -> list[dict[str, str]]:

        if period not in _TEAMS_PERIODS:

            raise ValueError(
                "Unsupported Teams report period."
            )

        endpoint = (
            "/reports/getTeamsUserActivityUserDetail"
            f"(period='{period}')"
        )

        return self._get_report_csv(endpoint)

    def get_organization(
        self,
    ) -> list[dict[str, Any]]:

        return self._get_collection(
            "/organization",
            params={
                "$select": "id,displayName",
            },
        )

    def get_subscribed_skus(
        self,
    ) -> list[dict[str, Any]]:

        return self._get_collection(
            "/subscribedSkus"
        )

    def get_users(
        self,
    ) -> list[dict[str, Any]]:

        # Retrieve only attributes required by
        # the aggregate synchronization service.

        return self._get_collection(
            "/users",
            params={
                "$select": (
                    "id,userPrincipalName,"
                    "department,assignedLicenses"
                ),
                "$top": "999",
            },
        )

    # ========================================================
    # Retry and throttling protection
    # ========================================================

    @staticmethod
    def _get_retry_delay(
        attempt: int,
        retry_after: str | None = None,
    ) -> float:

        delay = None

        if retry_after:

            value = retry_after.strip()

            if value.isascii() and value.isdecimal():

                # Avoid converting excessively large values.
                if len(value) > 10:

                    raise GraphResponseError(
                        "Requested retry delay exceeds "
                        "the configured limit."
                    )

                delay = float(int(value))

            else:

                try:

                    retry_date = parsedate_to_datetime(
                        value
                    )

                    if retry_date.tzinfo is None:

                        retry_date = retry_date.replace(
                            tzinfo=timezone.utc
                        )

                    delay = max(
                        0.0,
                        (
                            retry_date
                            - datetime.now(timezone.utc)
                        ).total_seconds(),
                    )

                except (
                    TypeError,
                    ValueError,
                    OverflowError,
                ):

                    delay = None

        if delay is not None:

            if (
                not math.isfinite(delay)
                or delay > _MAX_RETRY_DELAY_SECONDS
            ):

                raise GraphResponseError(
                    "Requested retry delay exceeds "
                    "the configured limit."
                )

            return delay

        # Exponential backoff with jitter.
        exponential_delay = (
            _INITIAL_RETRY_DELAY_SECONDS
            * (2 ** (attempt - 1))
        )

        jitter = random.uniform(0.0, 1.0)

        return min(
            exponential_delay + jitter,
            _MAX_RETRY_DELAY_SECONDS,
        )

    def _request_bytes(
        self,
        request: Request,
        *,
        max_bytes: int,
        operation: str,
        allow_report_redirect: bool = False,
    ) -> tuple[bytes, str | None]:

        for attempt in range(
            1,
            _MAX_REQUEST_ATTEMPTS + 1,
        ):

            retry_after = None

            try:

                with self._graph_opener.open(
                    request,
                    timeout=_REQUEST_TIMEOUT_SECONDS,
                ) as response:

                    body = self._read_limited_response(
                        response,
                        max_bytes,
                    )

                    return body, None

            except HTTPError as error:

                status = error.code

                headers = error.headers

                location = (
                    headers.get("Location")
                    if headers is not None
                    else None
                )

                retry_after = (
                    headers.get("Retry-After")
                    if headers is not None
                    else None
                )

                error.close()

                if status in _REDIRECT_STATUS_CODES:

                    if not allow_report_redirect:

                        raise GraphResponseError(
                            f"{operation}: unexpected redirect."
                        ) from None

                    if not location:

                        raise GraphResponseError(
                            "Report redirect did not "
                            "contain a download URL."
                        ) from None

                    self._validate_download_url(
                        location
                    )

                    return b"", location

                if status not in _RETRYABLE_STATUS_CODES:

                    raise GraphResponseError(
                        f"{operation} failed "
                        f"with HTTP {status}."
                    ) from None

                if attempt >= _MAX_REQUEST_ATTEMPTS:

                    raise GraphResponseError(
                        f"{operation} failed "
                        f"with HTTP {status} after "
                        "maximum retry attempts."
                    ) from None

            except ssl.SSLError:

                # TLS failures must not be bypassed.
                raise GraphResponseError(
                    f"{operation}: TLS validation "
                    "or connection failed."
                ) from None

            except URLError as error:

                if isinstance(
                    error.reason,
                    ssl.SSLError,
                ):

                    raise GraphResponseError(
                        f"{operation}: TLS validation "
                        "or connection failed."
                    ) from None

                if attempt >= _MAX_REQUEST_ATTEMPTS:

                    raise GraphResponseError(
                        f"{operation}: network request "
                        "failed after maximum retry attempts."
                    ) from None

            except (
                TimeoutError,
                ConnectionError,
                http.client.IncompleteRead,
                http.client.RemoteDisconnected,
            ):

                if attempt >= _MAX_REQUEST_ATTEMPTS:

                    raise GraphResponseError(
                        f"{operation}: connection failed "
                        "after maximum retry attempts."
                    ) from None

            except (OSError, http.client.HTTPException):

                raise GraphResponseError(
                    f"{operation}: network or "
                    "HTTP protocol failure."
                ) from None

            delay = self._get_retry_delay(
                attempt,
                retry_after,
            )

            time.sleep(delay)

        raise GraphResponseError(
            f"{operation}: request attempts exhausted."
        )

    # ========================================================
    # Response size protection
    # ========================================================

    @staticmethod
    def _read_limited_response(
        response: Any,
        max_bytes: int,
    ) -> bytes:

        content_length = response.headers.get(
            "Content-Length"
        )

        if content_length is not None:

            try:

                declared_length = int(content_length)

            except (TypeError, ValueError):

                raise GraphResponseError(
                    "Invalid response content length."
                ) from None

            if declared_length < 0:

                raise GraphResponseError(
                    "Invalid response content length."
                )

            if declared_length > max_bytes:

                raise GraphResponseError(
                    "Response exceeds configured size limit."
                )

        else:

            declared_length = None

        # Reject unexpected compressed response bodies.
        content_encoding = response.headers.get(
            "Content-Encoding",
            "identity",
        )

        if content_encoding.strip().lower() != "identity":

            raise GraphResponseError(
                "Unsupported response content encoding."
            )

        body = bytearray()

        while True:

            remaining = max_bytes + 1 - len(body)

            chunk = response.read(
                min(64 * 1024, remaining)
            )

            if not chunk:
                break

            body.extend(chunk)

            if len(body) > max_bytes:

                raise GraphResponseError(
                    "Response exceeds configured size limit."
                )

        if (
            declared_length is not None
            and len(body) != declared_length
        ):

            raise http.client.IncompleteRead(
                b"",
                declared_length - len(body),
            )

        return bytes(body)

    @staticmethod
    def _decode_json(
        body: bytes,
    ) -> dict[str, Any]:

        try:

            payload = json.loads(
                body.decode("utf-8")
            )

        except (
            UnicodeDecodeError,
            ValueError,
            RecursionError,
        ):

            raise GraphResponseError(
                "Microsoft Graph returned invalid JSON."
            ) from None

        if not isinstance(payload, dict):

            raise GraphResponseError(
                "Microsoft Graph returned "
                "an invalid JSON object."
            )

        return payload

    # ========================================================
    # CSV report retrieval
    # ========================================================

    def _get_report_csv(
        self,
        endpoint: str,
    ) -> list[dict[str, str]]:

        url = f"{_GRAPH_BASE_URL}{endpoint}"

        self._validate_graph_url(url)

        request = Request(
            url,
            headers={
                "Authorization": (
                    f"Bearer {self._get_access_token()}"
                ),
                "Accept": "text/csv",
                "Accept-Encoding": "identity",
            },
        )

        body, download_url = self._request_bytes(
            request,
            max_bytes=_MAX_CSV_RESPONSE_BYTES,
            operation="Microsoft Graph report request",
            allow_report_redirect=True,
        )

        if download_url is not None:

            self._validate_download_url(
                download_url
            )

            # Never forward the Graph bearer token
            # to the preauthenticated download URL.

            download_request = Request(
                download_url,
                headers={
                    "Accept": "text/csv",
                    "Accept-Encoding": "identity",
                },
            )

            body, _ = self._request_bytes(
                download_request,
                max_bytes=_MAX_CSV_RESPONSE_BYTES,
                operation="Microsoft report download",
            )

        try:

            csv_text = body.decode("utf-8-sig")

        except UnicodeDecodeError:

            raise GraphResponseError(
                "Report contains invalid UTF-8 data."
            ) from None

        rows: list[dict[str, str]] = []

        try:

            reader = csv.DictReader(
                StringIO(csv_text, newline=""),
                strict=True,
            )

            fieldnames = reader.fieldnames

            if (
                not fieldnames
                or any(
                    not field.strip()
                    for field in fieldnames
                )
                or len(set(fieldnames)) != len(fieldnames)
            ):

                raise GraphResponseError(
                    "Report contains an invalid CSV header."
                )

            for row in reader:

                if len(rows) >= _MAX_REPORT_RECORDS:

                    raise GraphResponseError(
                        "Report exceeds configured record limit."
                    )

                if (
                    None in row
                    or any(
                        value is None
                        for value in row.values()
                    )
                ):

                    raise GraphResponseError(
                        "Report contains malformed CSV records."
                    )

                rows.append(dict(row))

        except csv.Error:

            raise GraphResponseError(
                "Microsoft Graph returned invalid CSV."
            ) from None

        return rows

    # ========================================================
    # Collection retrieval and pagination
    # ========================================================

    def _get_collection(
        self,
        endpoint: str,
        params: dict[str, str] | None = None,
    ) -> list[dict[str, Any]]:

        url = f"{_GRAPH_BASE_URL}{endpoint}"

        if params:

            url = f"{url}?{urlencode(params)}"

        items: list[dict[str, Any]] = []

        visited_urls: set[str] = set()

        total_bytes = 0

        while url:

            self._validate_graph_url(url)

            if url in visited_urls:

                raise GraphResponseError(
                    "Microsoft Graph returned a repeated "
                    "pagination link."
                )

            if len(visited_urls) >= _MAX_COLLECTION_PAGES:

                raise GraphResponseError(
                    "Collection exceeds configured "
                    "pagination limit."
                )

            visited_urls.add(url)

            remaining_bytes = (
                _MAX_COLLECTION_BYTES - total_bytes
            )

            if remaining_bytes <= 0:

                raise GraphResponseError(
                    "Collection exceeds configured "
                    "total response size limit."
                )

            payload, response_bytes = self._get_json_page(
                url,
                max_bytes=min(
                    _MAX_JSON_RESPONSE_BYTES,
                    remaining_bytes,
                ),
            )

            total_bytes += response_bytes

            page_items = payload.get("value")

            if not isinstance(page_items, list):

                raise GraphResponseError(
                    "Microsoft Graph collection response "
                    "did not contain a value list."
                )

            if not all(
                isinstance(item, dict)
                for item in page_items
            ):

                raise GraphResponseError(
                    "Microsoft Graph returned invalid "
                    "collection records."
                )

            if (
                len(items) + len(page_items)
                > _MAX_COLLECTION_RECORDS
            ):

                raise GraphResponseError(
                    "Collection exceeds configured "
                    "record limit."
                )

            items.extend(page_items)

            next_link = payload.get(
                "@odata.nextLink"
            )

            if next_link is not None:

                if (
                    not isinstance(next_link, str)
                    or not next_link
                ):

                    raise GraphResponseError(
                        "Microsoft Graph returned "
                        "an invalid pagination link."
                    )

                self._validate_graph_url(
                    next_link
                )

            url = next_link or ""

        return items

    def _get_json_page(
        self,
        url: str,
        *,
        max_bytes: int,
    ) -> tuple[dict[str, Any], int]:

        self._validate_graph_url(url)

        request = Request(
            url,
            headers={
                "Authorization": (
                    f"Bearer {self._get_access_token()}"
                ),
                "Accept": "application/json",
                "Accept-Encoding": "identity",
            },
        )

        body, _ = self._request_bytes(
            request,
            max_bytes=max_bytes,
            operation="Microsoft Graph collection request",
        )

        return self._decode_json(body), len(body)

    def _get_json(
        self,
        url: str,
    ) -> dict[str, Any]:

        payload, _ = self._get_json_page(
            url,
            max_bytes=_MAX_JSON_RESPONSE_BYTES,
        )

        return payload

    # ========================================================
    # Microsoft Entra application authentication
    # ========================================================

    def _get_access_token(self) -> str:

        now = time.monotonic()

        if (
            self._access_token is not None
            and now
            < self._token_expires_at
            - _TOKEN_REFRESH_BUFFER_SECONDS
        ):

            return self._access_token

        tenant_id = quote(
            self._tenant_id,
            safe="",
        )

        token_url = (
            "https://login.microsoftonline.com/"
            f"{tenant_id}/oauth2/v2.0/token"
        )

        body = urlencode(
            {
                "client_id": self._client_id,
                "client_secret": self._client_secret,
                "scope": (
                    "https://graph.microsoft.com/.default"
                ),
                "grant_type": "client_credentials",
            }
        ).encode("utf-8")

        request = Request(
            token_url,
            data=body,
            headers={
                "Accept": "application/json",
                "Accept-Encoding": "identity",
                "Content-Type": (
                    "application/x-www-form-urlencoded"
                ),
            },
            method="POST",
        )

        response_body, _ = self._request_bytes(
            request,
            max_bytes=_MAX_TOKEN_RESPONSE_BYTES,
            operation="Microsoft Graph authentication",
        )

        payload = self._decode_json(
            response_body
        )

        access_token = payload.get(
            "access_token"
        )

        expires_in = payload.get(
            "expires_in"
        )

        if (
            not isinstance(access_token, str)
            or not access_token.strip()
            or any(
                ord(char) <= 32 or ord(char) >= 127
                for char in access_token
            )
            or isinstance(expires_in, bool)
            or not isinstance(expires_in, (int, float))
            or not 0 < expires_in <= 86400
        ):

            raise GraphResponseError(
                "Microsoft identity platform returned "
                "an invalid token response."
            )

        self._access_token = access_token

        self._token_expires_at = (
            now + expires_in
        )

        return access_token

    # ========================================================
    # URL security validation
    # ========================================================

    @staticmethod
    def _parse_secure_url(url: str) -> Any:

        if not isinstance(url, str) or not url:

            raise GraphResponseError(
                "Missing request URL."
            )

        if any(
            ord(char) <= 32 or ord(char) >= 127
            for char in url
        ) or "\\" in url:

            raise GraphResponseError(
                "Invalid request URL."
            )

        try:

            parsed_url = urlsplit(url)

            valid = (
                parsed_url.scheme == "https"
                and parsed_url.hostname is not None
                and parsed_url.username is None
                and parsed_url.password is None
                and parsed_url.port in (None, 443)
                and not parsed_url.fragment
            )

        except ValueError:

            raise GraphResponseError(
                "Invalid request URL."
            ) from None

        if not valid:

            raise GraphResponseError(
                "Untrusted request URL."
            )

        return parsed_url

    @staticmethod
    def _validate_graph_url(url: str) -> None:

        parsed_url = (
            MicrosoftGraphClient._parse_secure_url(url)
        )

        if (
            parsed_url.netloc.lower()
            != "graph.microsoft.com"
            or not parsed_url.path.startswith("/v1.0/")
        ):

            raise GraphResponseError(
                "Microsoft Graph returned a URL "
                "outside the trusted API endpoint."
            )

    @staticmethod
    def _validate_download_url(url: str) -> None:

        parsed_url = (
            MicrosoftGraphClient._parse_secure_url(url)
        )

        if (
            parsed_url.hostname
            not in _ALLOWED_REPORT_DOWNLOAD_HOSTS
        ):

            raise GraphResponseError(
                "Untrusted Microsoft Graph "
                "report download URL."
            )
