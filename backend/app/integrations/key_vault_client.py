from dataclasses import dataclass, field
from urllib.parse import urlsplit

from azure.core.exceptions import AzureError
from azure.identity import ClientSecretCredential
from azure.keyvault.secrets import SecretClient

from app.core.config import settings


class KeyVaultConfigurationError(RuntimeError):
    pass


class KeyVaultAccessError(RuntimeError):
    pass


@dataclass(frozen=True)
class GraphCredentials:
    tenant_id: str
    client_id: str
    client_secret: str = field(repr=False)


def get_graph_credentials() -> GraphCredentials:
    vault_url = settings.KEY_VAULT_URL
    tenant_id = settings.KEY_VAULT_TENANT_ID
    client_id = settings.KEY_VAULT_CLIENT_ID
    client_secret = settings.KEY_VAULT_CLIENT_SECRET

    if not all([
        vault_url,
        tenant_id,
        client_id,
        client_secret,
    ]):
        raise KeyVaultConfigurationError(
            "Azure Key Vault configuration is incomplete."
        )

    parsed_url = urlsplit(vault_url)

    if (
        parsed_url.scheme != "https"
        or not parsed_url.hostname
        or not parsed_url.hostname.endswith(".vault.azure.net")
        or parsed_url.username
        or parsed_url.password
        or parsed_url.port not in (None, 443)
        or parsed_url.path not in ("", "/")
        or parsed_url.query
        or parsed_url.fragment
    ):
        raise KeyVaultConfigurationError(
            "Invalid Azure Key Vault URL."
        )

    try:
        with ClientSecretCredential(
            tenant_id=tenant_id,
            client_id=client_id,
            client_secret=client_secret,
        ) as credential:

            with SecretClient(
                vault_url=vault_url,
                credential=credential,
            ) as client:

                graph_tenant_id = client.get_secret(
                    settings.KEY_VAULT_GRAPH_TENANT_ID_SECRET_NAME
                ).value

                graph_client_id = client.get_secret(
                    settings.KEY_VAULT_GRAPH_CLIENT_ID_SECRET_NAME
                ).value

                graph_client_secret = client.get_secret(
                    settings.KEY_VAULT_GRAPH_CLIENT_SECRET_NAME
                ).value

    except AzureError:
        raise KeyVaultAccessError(
            "Unable to retrieve Microsoft Graph credentials "
            "from Azure Key Vault."
        ) from None

    if not all([
        graph_tenant_id,
        graph_client_id,
        graph_client_secret,
    ]):
        raise KeyVaultAccessError(
            "One or more Microsoft Graph credentials are empty."
        )

    return GraphCredentials(
        tenant_id=graph_tenant_id,
        client_id=graph_client_id,
        client_secret=graph_client_secret,
    )