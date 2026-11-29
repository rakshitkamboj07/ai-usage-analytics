import msal

from app.integrations.key_vault_client import (
    get_graph_credentials,
)


class GraphAuth:

    @staticmethod
    def get_access_token() -> str:
        credentials = get_graph_credentials()

        authority = (
            "https://login.microsoftonline.com/"
            f"{credentials.tenant_id}"
        )

        app = msal.ConfidentialClientApplication(
            client_id=credentials.client_id,
            client_credential=credentials.client_secret,
            authority=authority,
        )

        result = app.acquire_token_for_client(
            scopes=["https://graph.microsoft.com/.default"]
        )

        access_token = result.get("access_token")

        if (
            not isinstance(access_token, str)
            or not access_token.strip()
        ):
            raise RuntimeError(
                "Unable to obtain a Microsoft Graph access token."
            )

        return access_token