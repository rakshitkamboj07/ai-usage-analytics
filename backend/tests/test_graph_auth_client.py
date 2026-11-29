
import asyncio
from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest

from app.integrations.microsoft_graph import auth, client


# ============================================================
# Graph authentication tests
# ============================================================


@pytest.fixture(autouse=True)
def mock_key_vault(monkeypatch):
    credentials = SimpleNamespace(
        tenant_id="test-tenant-id",
        client_id="test-client-id",
        client_secret="test-client-secret",
    )

    credential_provider = Mock(return_value=credentials)

    monkeypatch.setattr(
        auth,
        "get_graph_credentials",
        credential_provider,
    )

    return credential_provider


def test_graph_auth_rejects_missing_credentials(
    monkeypatch,
    mock_key_vault,
) -> None:

    mock_key_vault.side_effect = ValueError(
        "Microsoft Graph credentials are incomplete."
    )

    confidential_client = Mock()

    monkeypatch.setattr(
        auth.msal,
        "ConfidentialClientApplication",
        confidential_client,
    )

    with pytest.raises(
        ValueError,
        match="credentials are incomplete",
    ):
        auth.GraphAuth.get_access_token()

    mock_key_vault.assert_called_once_with()
    confidential_client.assert_not_called()


def test_graph_auth_returns_application_token(
    monkeypatch,
    mock_key_vault,
) -> None:

    acquire_token = Mock(
        return_value={"access_token": "test-token"}
    )

    application = Mock(
        acquire_token_for_client=acquire_token
    )

    confidential_client = Mock(
        return_value=application
    )

    monkeypatch.setattr(
        auth.msal,
        "ConfidentialClientApplication",
        confidential_client,
    )

    token = auth.GraphAuth.get_access_token()

    assert token == "test-token"

    mock_key_vault.assert_called_once_with()

    confidential_client.assert_called_once_with(
        client_id="test-client-id",
        client_credential="test-client-secret",
        authority=(
            "https://login.microsoftonline.com/"
            "test-tenant-id"
        ),
    )

    acquire_token.assert_called_once_with(
        scopes=[
            "https://graph.microsoft.com/.default"
        ]
    )


@pytest.mark.parametrize(
    "token_response",
    [
        {},
        {"access_token": None},
        {"access_token": ""},
        {"access_token": "   "},
        {"access_token": 123},
        {"error": "invalid_client"},
    ],
)
def test_graph_auth_rejects_invalid_token_response(
    monkeypatch,
    token_response,
) -> None:

    application = Mock(
        acquire_token_for_client=Mock(
            return_value=token_response
        )
    )

    monkeypatch.setattr(
        auth.msal,
        "ConfidentialClientApplication",
        Mock(return_value=application),
    )

    with pytest.raises(
        RuntimeError,
        match=(
            "Unable to obtain a Microsoft Graph "
            "access token"
        ),
    ):
        auth.GraphAuth.get_access_token()


def test_graph_auth_propagates_key_vault_failure(
    monkeypatch,
    mock_key_vault,
) -> None:

    mock_key_vault.side_effect = RuntimeError(
        "Unable to retrieve Microsoft Graph credentials."
    )

    confidential_client = Mock()

    monkeypatch.setattr(
        auth.msal,
        "ConfidentialClientApplication",
        confidential_client,
    )

    with pytest.raises(
        RuntimeError,
        match="Unable to retrieve Microsoft Graph credentials",
    ):
        auth.GraphAuth.get_access_token()

    mock_key_vault.assert_called_once_with()
    confidential_client.assert_not_called()


# ============================================================
# Asynchronous Graph client tests
# ============================================================


def test_graph_client_get_sends_bearer_token_and_returns_json(
    monkeypatch,
) -> None:

    response = Mock()

    response.json.return_value = {
        "value": [{"id": "user-1"}]
    }

    class FakeAsyncClient:

        async def __aenter__(self):
            return self

        async def __aexit__(
            self,
            exc_type,
            exc_value,
            traceback,
        ):
            return False

        async def get(self, url, headers):
            self.url = url
            self.headers = headers
            return response

    fake_client = FakeAsyncClient()

    monkeypatch.setattr(
        client.httpx,
        "AsyncClient",
        lambda: fake_client,
    )

    monkeypatch.setattr(
        client.settings,
        "GRAPH_BASE_URL",
        "https://graph.example.test/v1.0",
    )

    result = asyncio.run(
        client.GraphClient(
            "test-token"
        ).get("users?$top=1")
    )

    assert result == {
        "value": [{"id": "user-1"}]
    }

    assert fake_client.url == (
        "https://graph.example.test/v1.0/users?$top=1"
    )

    assert fake_client.headers == {
        "Authorization": "Bearer test-token"
    }

    response.raise_for_status.assert_called_once_with()


def test_graph_client_propagates_http_errors(
    monkeypatch,
) -> None:

    response = Mock()

    response.raise_for_status.side_effect = (
        httpx.HTTPStatusError(
            "Forbidden",
            request=httpx.Request(
                "GET",
                "https://graph.example.test/users",
            ),
            response=httpx.Response(403),
        )
    )

    class FakeAsyncClient:

        async def __aenter__(self):
            return self

        async def __aexit__(
            self,
            exc_type,
            exc_value,
            traceback,
        ):
            return False

        async def get(self, url, headers):
            return response

    monkeypatch.setattr(
        client.httpx,
        "AsyncClient",
        FakeAsyncClient,
    )

    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(
            client.GraphClient(
                "test-token"
            ).get("users")
        )
