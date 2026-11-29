
import io
import json
import ssl

from email.message import Message
from unittest.mock import Mock
from urllib.error import HTTPError, URLError
from urllib.request import Request

import pytest

from app.integrations import microsoft_graph_client as graph


GRAPH_URL = "https://graph.microsoft.com/v1.0/users"

DOWNLOAD_URL = (
    "https://reportssea.office.com/report?token=synthetic"
)


class FakeResponse(io.BytesIO):

    def __init__(self, body, headers=None):

        super().__init__(body)

        self.headers = Message()

        for key, value in (headers or {}).items():
            self.headers[key] = str(value)


def json_response(payload):

    return FakeResponse(
        json.dumps(payload).encode("utf-8")
    )


def http_error(status, headers=None):

    message = Message()

    for key, value in (headers or {}).items():
        message[key] = str(value)

    return HTTPError(
        GRAPH_URL,
        status,
        "Synthetic HTTP error",
        message,
        io.BytesIO(b""),
    )


@pytest.fixture
def client(monkeypatch):

    instance = graph.MicrosoftGraphClient(
        tenant_id="test-tenant",
        client_id="test-client",
        client_secret="test-secret",
    )

    instance._graph_opener = Mock()

    monkeypatch.setattr(
        graph.time,
        "sleep",
        Mock(),
    )

    monkeypatch.setattr(
        graph.random,
        "uniform",
        lambda *_: 0.0,
    )

    return instance


@pytest.fixture
def authenticated_client(client, monkeypatch):

    monkeypatch.setattr(
        client,
        "_get_access_token",
        Mock(return_value="test-token"),
    )

    return client


# ============================================================
# Credential configuration
# ============================================================


def test_missing_credentials_rejected():

    with pytest.raises(graph.GraphConfigurationError):

        graph.MicrosoftGraphClient(
            tenant_id="test-tenant",
            client_id=None,
            client_secret="test-secret",
        )


def test_key_vault_credentials_used(monkeypatch):

    credentials = Mock(
        tenant_id="vault-tenant",
        client_id="vault-client",
        client_secret="vault-secret",
    )

    provider = Mock(return_value=credentials)

    monkeypatch.setattr(
        graph,
        "get_graph_credentials",
        provider,
    )

    instance = graph.MicrosoftGraphClient()

    provider.assert_called_once_with()

    assert instance._tenant_id == "vault-tenant"
    assert instance._client_id == "vault-client"
    assert instance._client_secret == "vault-secret"


# ============================================================
# Access token handling
# ============================================================


def test_access_token_cached(client):

    client._graph_opener.open.return_value = (
        json_response({
            "access_token": "test-token",
            "expires_in": 3600,
        })
    )

    assert client._get_access_token() == "test-token"
    assert client._get_access_token() == "test-token"

    assert client._graph_opener.open.call_count == 1


def test_expired_token_refreshed(client):

    client._access_token = "expired-token"
    client._token_expires_at = 0

    client._graph_opener.open.return_value = (
        json_response({
            "access_token": "new-token",
            "expires_in": 3600,
        })
    )

    assert client._get_access_token() == "new-token"

    assert client._graph_opener.open.call_count == 1


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"access_token": "", "expires_in": 3600},
        {"access_token": 123, "expires_in": 3600},
        {"access_token": "token\ninvalid", "expires_in": 3600},
        {"access_token": "token", "expires_in": 0},
        {"access_token": "token", "expires_in": -1},
        {"access_token": "token", "expires_in": True},
        {"access_token": "token", "expires_in": 86401},
    ],
)
def test_invalid_token_response_rejected(client, payload):

    client._graph_opener.open.return_value = (
        json_response(payload)
    )

    with pytest.raises(graph.GraphResponseError):

        client._get_access_token()


# ============================================================
# Retry and throttling handling
# ============================================================


def test_throttling_respects_retry_after(client):

    client._graph_opener.open.side_effect = [
        http_error(429, {"Retry-After": "5"}),
        FakeResponse(b"success"),
    ]

    body, redirect = client._request_bytes(
        Request(GRAPH_URL),
        max_bytes=100,
        operation="Test request",
    )

    assert body == b"success"
    assert redirect is None

    graph.time.sleep.assert_called_once_with(5.0)

    assert client._graph_opener.open.call_count == 2


@pytest.mark.parametrize(
    "status",
    [500, 502, 503, 504],
)
def test_transient_http_errors_retried(client, status):

    client._graph_opener.open.side_effect = [
        http_error(status),
        FakeResponse(b"success"),
    ]

    body, _ = client._request_bytes(
        Request(GRAPH_URL),
        max_bytes=100,
        operation="Test request",
    )

    assert body == b"success"

    assert client._graph_opener.open.call_count == 2


@pytest.mark.parametrize(
    "status",
    [400, 401, 403, 404],
)
def test_permanent_http_errors_not_retried(client, status):

    client._graph_opener.open.side_effect = (
        http_error(status)
    )

    with pytest.raises(
        graph.GraphResponseError,
        match=f"HTTP {status}",
    ):

        client._request_bytes(
            Request(GRAPH_URL),
            max_bytes=100,
            operation="Test request",
        )

    assert client._graph_opener.open.call_count == 1

    graph.time.sleep.assert_not_called()


def test_retry_attempts_are_bounded(client):

    client._graph_opener.open.side_effect = [
        http_error(503)
        for _ in range(graph._MAX_REQUEST_ATTEMPTS)
    ]

    with pytest.raises(
        graph.GraphResponseError,
        match="maximum retry attempts",
    ):

        client._request_bytes(
            Request(GRAPH_URL),
            max_bytes=100,
            operation="Test request",
        )

    assert client._graph_opener.open.call_count == 4

    assert graph.time.sleep.call_count == 3


def test_exponential_backoff(client):

    assert client._get_retry_delay(1) == 1.0
    assert client._get_retry_delay(2) == 2.0
    assert client._get_retry_delay(3) == 4.0


def test_excessive_retry_after_rejected(client):

    client._graph_opener.open.side_effect = (
        http_error(429, {"Retry-After": "300"})
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="configured limit",
    ):

        client._request_bytes(
            Request(GRAPH_URL),
            max_bytes=100,
            operation="Test request",
        )

    graph.time.sleep.assert_not_called()

    assert client._graph_opener.open.call_count == 1


def test_timeout_retried(client):

    client._graph_opener.open.side_effect = [
        TimeoutError(),
        FakeResponse(b"success"),
    ]

    body, _ = client._request_bytes(
        Request(GRAPH_URL),
        max_bytes=100,
        operation="Test request",
    )

    assert body == b"success"

    assert client._graph_opener.open.call_count == 2


def test_tls_failure_not_retried(client):

    client._graph_opener.open.side_effect = (
        URLError(
            ssl.SSLCertVerificationError(
                "Certificate verification failed"
            )
        )
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="TLS validation",
    ):

        client._request_bytes(
            Request(GRAPH_URL),
            max_bytes=100,
            operation="Test request",
        )

    assert client._graph_opener.open.call_count == 1

    graph.time.sleep.assert_not_called()


# ============================================================
# URL security
# ============================================================


@pytest.mark.parametrize(
    "url",
    [
        "https://reports.office.com/report",
        "https://reportssea.office.com/report",
    ],
)
def test_trusted_download_hosts_accepted(url):

    graph.MicrosoftGraphClient._validate_download_url(url)


@pytest.mark.parametrize(
    "url",
    [
        "http://reportssea.office.com/report",
        "https://example.com/report",
        "https://reportssea.office.com.example.com/report",
        "https://reportssea.office.com@evil.example/report",
        "https://user@reportssea.office.com/report",
        "https://reportssea.office.com:8080/report",
        "https://127.0.0.1/report",
        "https://169.254.169.254/report",
        "https://reportssea.office.com/report#fragment",
        "https://reportssea.office.com\\@evil.example/report",
        "https://reportssea.office.com/\nreport",
        "",
    ],
)
def test_untrusted_download_urls_rejected(url):

    with pytest.raises(graph.GraphResponseError):

        graph.MicrosoftGraphClient._validate_download_url(
            url
        )


@pytest.mark.parametrize(
    "url",
    [
        "http://graph.microsoft.com/v1.0/users",
        "https://evil.example/v1.0/users",
        "https://graph.microsoft.com.evil.example/v1.0/users",
        "https://graph.microsoft.com/beta/users",
        "https://graph.microsoft.com:8080/v1.0/users",
        "https://user@graph.microsoft.com/v1.0/users",
        "https://graph.microsoft.com/v1.0/users#fragment",
    ],
)
def test_untrusted_graph_urls_rejected(url):

    with pytest.raises(graph.GraphResponseError):

        graph.MicrosoftGraphClient._validate_graph_url(
            url
        )


def test_unexpected_redirect_rejected(client):

    client._graph_opener.open.side_effect = (
        http_error(302, {"Location": DOWNLOAD_URL})
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="unexpected redirect",
    ):

        client._request_bytes(
            Request(GRAPH_URL),
            max_bytes=100,
            operation="Test request",
        )

    assert client._graph_opener.open.call_count == 1


# ============================================================
# Response size protection
# ============================================================


def test_declared_response_size_limit():

    response = FakeResponse(
        b"abc",
        {"Content-Length": "1000"},
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="size limit",
    ):

        graph.MicrosoftGraphClient._read_limited_response(
            response,
            100,
        )


def test_actual_response_size_limit():

    response = FakeResponse(b"x" * 101)

    with pytest.raises(
        graph.GraphResponseError,
        match="size limit",
    ):

        graph.MicrosoftGraphClient._read_limited_response(
            response,
            100,
        )


def test_exact_response_size_accepted():

    response = FakeResponse(b"x" * 100)

    body = (
        graph.MicrosoftGraphClient._read_limited_response(
            response,
            100,
        )
    )

    assert len(body) == 100


def test_compressed_response_rejected():

    response = FakeResponse(
        b"compressed-data",
        {"Content-Encoding": "gzip"},
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="content encoding",
    ):

        graph.MicrosoftGraphClient._read_limited_response(
            response,
            100,
        )


@pytest.mark.parametrize(
    "body",
    [
        b"invalid-json",
        b"[]",
        b"null",
        b"\xff",
    ],
)
def test_invalid_json_rejected(body):

    with pytest.raises(graph.GraphResponseError):

        graph.MicrosoftGraphClient._decode_json(body)


# ============================================================
# CSV download security
# ============================================================


def test_report_download_does_not_forward_bearer_token(
    authenticated_client,
):

    instance = authenticated_client

    instance._graph_opener.open.side_effect = [
        http_error(302, {"Location": DOWNLOAD_URL}),
        FakeResponse(
            b"User Principal Name,Report Period\n"
            b"synthetic@example.test,90\n"
        ),
    ]

    rows = instance.get_copilot_usage_report("D90")

    assert len(rows) == 1

    calls = instance._graph_opener.open.call_args_list

    graph_request = calls[0].args[0]
    download_request = calls[1].args[0]

    assert graph_request.get_header(
        "Authorization"
    ) == "Bearer test-token"

    assert download_request.get_header(
        "Authorization"
    ) is None

    assert download_request.full_url == DOWNLOAD_URL


def test_untrusted_report_redirect_blocked(
    authenticated_client,
):

    instance = authenticated_client

    instance._graph_opener.open.side_effect = (
        http_error(
            302,
            {"Location": "https://evil.example/report"},
        )
    )

    with pytest.raises(graph.GraphResponseError):

        instance.get_copilot_usage_report("D90")

    assert instance._graph_opener.open.call_count == 1


@pytest.mark.parametrize(
    "body",
    [
        b"",
        b"name,name\none,two\n",
        b"name,period\none\n",
        b"name,period\none,90,extra\n",
        b"\xff",
    ],
)
def test_malformed_csv_rejected(
    authenticated_client,
    body,
):

    authenticated_client._graph_opener.open.return_value = (
        FakeResponse(body)
    )

    with pytest.raises(graph.GraphResponseError):

        authenticated_client.get_copilot_usage_report(
            "D90"
        )


def test_csv_record_limit(
    authenticated_client,
    monkeypatch,
):

    monkeypatch.setattr(
        graph,
        "_MAX_REPORT_RECORDS",
        1,
    )

    authenticated_client._graph_opener.open.return_value = (
        FakeResponse(
            b"name,period\none,90\ntwo,90\n"
        )
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="record limit",
    ):

        authenticated_client.get_copilot_usage_report(
            "D90"
        )


# ============================================================
# Collection pagination
# ============================================================


def test_collection_pagination(authenticated_client):

    instance = authenticated_client

    instance._graph_opener.open.side_effect = [
        json_response({
            "value": [{"id": "user-1"}],
            "@odata.nextLink": (
                GRAPH_URL + "?page=2"
            ),
        }),
        json_response({
            "value": [{"id": "user-2"}],
        }),
    ]

    rows = instance._get_collection("/users")

    assert rows == [
        {"id": "user-1"},
        {"id": "user-2"},
    ]

    assert instance._graph_opener.open.call_count == 2


def test_repeated_pagination_link_rejected(
    authenticated_client,
):

    authenticated_client._graph_opener.open.return_value = (
        json_response({
            "value": [{"id": "user-1"}],
            "@odata.nextLink": GRAPH_URL,
        })
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="repeated pagination",
    ):

        authenticated_client._get_collection("/users")


def test_untrusted_pagination_link_rejected(
    authenticated_client,
):

    authenticated_client._graph_opener.open.return_value = (
        json_response({
            "value": [{"id": "user-1"}],
            "@odata.nextLink": (
                "https://evil.example/users"
            ),
        })
    )

    with pytest.raises(graph.GraphResponseError):

        authenticated_client._get_collection("/users")

    assert (
        authenticated_client._graph_opener.open.call_count
        == 1
    )


def test_pagination_limit(
    authenticated_client,
    monkeypatch,
):

    monkeypatch.setattr(
        graph,
        "_MAX_COLLECTION_PAGES",
        1,
    )

    authenticated_client._graph_opener.open.return_value = (
        json_response({
            "value": [{"id": "user-1"}],
            "@odata.nextLink": GRAPH_URL + "?page=2",
        })
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="pagination limit",
    ):

        authenticated_client._get_collection("/users")


def test_collection_record_limit(
    authenticated_client,
    monkeypatch,
):

    monkeypatch.setattr(
        graph,
        "_MAX_COLLECTION_RECORDS",
        1,
    )

    authenticated_client._graph_opener.open.return_value = (
        json_response({
            "value": [
                {"id": "user-1"},
                {"id": "user-2"},
            ],
        })
    )

    with pytest.raises(
        graph.GraphResponseError,
        match="record limit",
    ):

        authenticated_client._get_collection("/users")


def test_directory_data_minimization(client, monkeypatch):

    collection = Mock(return_value=[])

    monkeypatch.setattr(
        client,
        "_get_collection",
        collection,
    )

    client.get_users()

    collection.assert_called_once_with(
        "/users",
        params={
            "$select": (
                "id,userPrincipalName,"
                "department,assignedLicenses"
            ),
            "$top": "999",
        },
    )


def test_sensitive_http_error_details_not_exposed(client):

    sensitive_url = (
        "https://reportssea.office.com/"
        "report?token=synthetic-secret"
    )

    client._graph_opener.open.side_effect = HTTPError(
        sensitive_url,
        403,
        "Sensitive synthetic error details",
        Message(),
        io.BytesIO(b"synthetic-secret"),
    )

    with pytest.raises(graph.GraphResponseError) as error:

        client._request_bytes(
            Request(sensitive_url),
            max_bytes=100,
            operation="Report download",
        )

    message = str(error.value)

    assert "synthetic-secret" not in message
    assert sensitive_url not in message
    assert "Sensitive synthetic error details" not in message
    assert "HTTP 403" in message
