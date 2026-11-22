

from typing import Any

import jwt
from jwt import PyJWKClient, InvalidTokenError
from fastapi import Depends, HTTPException, status
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)

from app.core.config import settings


bearer_scheme = HTTPBearer(auto_error=False)

_jwks_clients: dict[str, PyJWKClient] = {}


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing access token",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _jwks_client(tenant_id: str) -> PyJWKClient:
    if tenant_id not in _jwks_clients:
        url = (
            f"https://login.microsoftonline.com/"
            f"{tenant_id}/discovery/v2.0/keys"
        )

        _jwks_clients[tenant_id] = PyJWKClient(
            url,
            cache_jwk_set=True,
            lifespan=300,
            timeout=5,
        )

    return _jwks_clients[tenant_id]


def validate_access_token(token: str) -> dict[str, Any]:
    tenant_id = settings.AUTH_TENANT_ID
    audience = settings.AUTH_AUDIENCE

    if not tenant_id or not audience:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured",
        )

    # Require an explicit list of trusted client applications.
    allowed_client_ids = {
        client_id.strip().lower()
        for client_id in (
            settings.AUTH_ALLOWED_CLIENT_IDS or ""
        ).split(",")
        if client_id.strip()
    }

    if not allowed_client_ids:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Trusted client configuration is missing",
        )

    issuer = (
        f"https://login.microsoftonline.com/"
        f"{tenant_id}/v2.0"
    )

    try:
        signing_key = _jwks_client(
            tenant_id
        ).get_signing_key_from_jwt(token)

        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=audience,
            issuer=issuer,
            leeway=30,
            options={
                "require": [
                    "exp",
                    "iat",
                    "nbf",
                    "iss",
                    "aud",
                    "tid",
                    "oid",
                ],
            },
        )

    except (InvalidTokenError, ValueError, TypeError):
        raise _unauthorized() from None

    except Exception:
        # Do not expose token or signing-key errors.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Token verification temporarily unavailable",
        ) from None

    # Verify the token belongs to the configured tenant.
    if claims.get("tid") != tenant_id:
        raise _unauthorized()

    # Only accept Microsoft Entra v2 tokens.
    if claims.get("ver") != "2.0":
        raise _unauthorized()

    # Reject tokens explicitly identified as app-only.
    if claims.get("idtyp") == "app":
        raise _unauthorized()

    # Require a valid user object identifier.
    user_id = claims.get("oid")

    if not isinstance(user_id, str) or not user_id:
        raise _unauthorized()

    # Microsoft Entra v2 access tokens identify the
    # requesting client application through the azp claim.
    authorized_party = claims.get("azp")

    if (
        not isinstance(authorized_party, str)
        or authorized_party.lower() not in allowed_client_ids
    ):
        raise _unauthorized()

    return claims


def get_current_claims(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
) -> dict[str, Any]:
    if credentials is None:
        raise _unauthorized()

    return validate_access_token(credentials.credentials)


def require_analytics_reader(
    claims: dict[str, Any] = Depends(get_current_claims),
) -> dict[str, Any]:
    roles = claims.get("roles", [])

    if not isinstance(roles, list) or not all(
        isinstance(role, str) for role in roles
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    allowed_roles = {
        settings.AUTH_READER_ROLE,
        settings.AUTH_ADMIN_ROLE,
    }

    if not allowed_roles.intersection(roles):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Analytics access required",
        )

    return claims


def require_analytics_admin(
    claims: dict[str, Any] = Depends(
        require_analytics_reader
    ),
) -> dict[str, Any]:
    if settings.AUTH_ADMIN_ROLE not in claims["roles"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required",
        )

    return claims

def get_current_claims(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
) -> dict[str, Any]:
    if credentials is None:
        raise _unauthorized()

    return validate_access_token(credentials.credentials)


def require_analytics_reader(
    claims: dict[str, Any] = Depends(get_current_claims),
) -> dict[str, Any]:
    roles = claims.get("roles", [])

    if not isinstance(roles, list):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    allowed_roles = {
        settings.AUTH_READER_ROLE,
        settings.AUTH_ADMIN_ROLE,
    }

    if not allowed_roles.intersection(roles):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Analytics access required",
        )

    return claims


def require_analytics_admin(
    claims: dict[str, Any] = Depends(
        require_analytics_reader
    ),
) -> dict[str, Any]:
    if settings.AUTH_ADMIN_ROLE not in claims["roles"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required",
        )

    return claims
