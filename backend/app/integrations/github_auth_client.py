"""
AI Usage Pulse - GitHub App Authentication Client

Provides:
- RSA private key authentication
- GitHub App JWT generation
- Installation verification
- Installation access token generation
- Automatic token renewal
- Thread-safe token caching
- Secure authentication error handling

GitHub credentials remain backend-only.
"""

import time

from datetime import datetime
from pathlib import Path
from threading import Lock

import httpx
import jwt

from cryptography.hazmat.primitives.asymmetric.rsa import (
    RSAPrivateKey,
)

from cryptography.hazmat.primitives.serialization import (
    load_pem_private_key,
)

from app.core.config import settings


# ============================================================
# SECTION 01 - Authentication Errors
# ============================================================

class GitHubAuthError(RuntimeError):
    """
    Safe GitHub authentication exception.

    Never include private keys, authorization headers,
    JWTs or installation tokens in exception messages.
    """

    pass


# ============================================================
# SECTION 02 - GitHub Authentication Client
# ============================================================

class GitHubAuthClient:

    def __init__(self):

        self._lock = Lock()

        self._token: str | None = None

        self._refresh_at: float = 0.0


    # ========================================================
    # SECTION 03 - GitHub App JWT Generation
    # ========================================================

    def _app_jwt(self) -> str:

        client_id = (
            settings.GITHUB_CLIENT_ID or ""
        ).strip()

        path = settings.GITHUB_PRIVATE_KEY_PATH

        if not settings.GITHUB_COPILOT_ENABLED:

            raise GitHubAuthError(
                "GitHub Copilot integration is disabled."
            )

        if not all(
            (
                client_id,
                path,
                settings.GITHUB_APP_ID,
                settings.GITHUB_INSTALLATION_ID,
            )
        ):

            raise GitHubAuthError(
                "Incomplete GitHub App configuration."
            )

        try:

            # Load the RSA private key from the
            # configured backend-only location.

            key = load_pem_private_key(
                Path(path).expanduser().read_bytes(),
                password=None,
            )

            if (
                not isinstance(key, RSAPrivateKey)
                or key.key_size < 2048
            ):

                raise ValueError(
                    "Invalid RSA private key."
                )

            now = int(time.time())

            # Allow 60 seconds of clock drift.
            # JWT remains short-lived.

            return jwt.encode(
                {
                    "iat": now - 60,
                    "exp": now + 480,
                    "iss": client_id,
                },
                key,
                algorithm="RS256",
            )

        except Exception:

            raise GitHubAuthError(
                "Unable to load the RSA key "
                "or sign the GitHub App JWT."
            ) from None


    # ========================================================
    # SECTION 04 - Authenticated GitHub API Requests
    # ========================================================

    def _request(
        self,
        method: str,
    ) -> dict:

        if method not in ("GET", "POST"):

            raise GitHubAuthError(
                "Unsupported authentication request."
            )

        installation_id = (
            settings.GITHUB_INSTALLATION_ID
        )

        url = (
            "https://api.github.com"
            f"/app/installations/{installation_id}"
        )

        if method == "POST":

            url += "/access_tokens"

        headers = {
            "Authorization": (
                f"Bearer {self._app_jwt()}"
            ),
            "Accept": (
                "application/vnd.github+json"
            ),
            "X-GitHub-Api-Version": "2026-03-10",
            "User-Agent": "AI-Usage-Pulse",
        }

        try:

            transport = httpx.HTTPTransport(
                retries=settings.GITHUB_MAX_RETRIES,
            )

            with httpx.Client(
                timeout=(
                    settings.GITHUB_REQUEST_TIMEOUT_SECONDS
                ),
                follow_redirects=False,
                transport=transport,
            ) as client:

                response = client.request(
                    method,
                    url,
                    headers=headers,
                )

        except httpx.HTTPError:

            raise GitHubAuthError(
                "GitHub connection failed. "
                "Check network access and TLS configuration."
            ) from None

        expected_status = (
            201 if method == "POST" else 200
        )

        if response.status_code != expected_status:

            raise GitHubAuthError(
                f"GitHub {method} installation API "
                f"returned HTTP {response.status_code}."
            )

        try:

            data = response.json()

            if not isinstance(data, dict):

                raise ValueError(
                    "Unexpected response format."
                )

            return data

        except ValueError:

            raise GitHubAuthError(
                "Invalid GitHub API response."
            ) from None


    # ========================================================
    # SECTION 05 - GitHub Installation Verification
    # ========================================================

    def installation_info(self) -> dict:

        """
        Verify the configured GitHub App installation.

        Return only non-secret installation metadata.
        """

        data = self._request("GET")

        if (
            data.get("id")
            != settings.GITHUB_INSTALLATION_ID

            or data.get("app_id")
            != settings.GITHUB_APP_ID

            or data.get("suspended_at") is not None
        ):

            raise GitHubAuthError(
                "Installation mismatch or "
                "suspended GitHub installation."
            )

        account = data.get("account") or {}

        if not isinstance(account, dict):

            raise GitHubAuthError(
                "Invalid installation account information."
            )

        permissions = data.get("permissions") or {}

        if not isinstance(permissions, dict):

            raise GitHubAuthError(
                "Invalid installation permissions."
            )

        return {
            "account": (
                account.get("login")
                or account.get("slug")
            ),

            "type": data.get("target_type"),

            "permissions": permissions,
        }


    # ========================================================
    # SECTION 06 - Installation Access Token
    # ========================================================

    def get_access_token(self) -> str:

        """
        Return a valid GitHub installation access token.

        Generate a fresh token when the existing token
        reaches its configured refresh window.
        """

        with self._lock:

            if not settings.GITHUB_COPILOT_ENABLED:

                raise GitHubAuthError(
                    "GitHub Copilot integration is disabled."
                )

            # Reuse the existing valid token.

            if (
                self._token
                and time.monotonic() < self._refresh_at
            ):

                return self._token

            # Verify installation before generating
            # a new access token.

            self.installation_info()

            data = self._request("POST")

            token = data.get("token")

            if (
                not isinstance(token, str)
                or not token
                or any(
                    character.isspace()
                    for character in token
                )
            ):

                raise GitHubAuthError(
                    "Missing or invalid GitHub "
                    "installation access token."
                )

            # =================================================
            # Validate GitHub token expiration
            # =================================================

            try:

                expiry = datetime.fromisoformat(
                    data["expires_at"].replace(
                        "Z",
                        "+00:00",
                    )
                )

                if expiry.tzinfo is None:

                    raise ValueError(
                        "Missing expiration timezone."
                    )

                ttl = (
                    expiry.timestamp()
                    - time.time()
                    - settings.GITHUB_TOKEN_REFRESH_BUFFER_SECONDS
                )

                if ttl <= 0:

                    raise ValueError(
                        "Installation token is near expiry."
                    )

            except (
                KeyError,
                AttributeError,
                TypeError,
                ValueError,
                OverflowError,
                OSError,
            ):

                raise GitHubAuthError(
                    "Invalid or near-expiry GitHub "
                    "installation access token."
                ) from None

            # =================================================
            # Cache the token in backend memory
            # =================================================

            self._token = token

            self._refresh_at = (
                time.monotonic() + ttl
            )

            return token


    # ========================================================
    # SECTION 07 - Token Cache Invalidation
    # ========================================================

    def invalidate(self) -> None:

        """
        Remove the locally cached installation token.

        This does not revoke the token on GitHub.
        """

        with self._lock:

            self._token = None

            self._refresh_at = 0.0


# ============================================================
# SECTION 08 - Shared Authentication Client
# ============================================================

github_auth_client = GitHubAuthClient()