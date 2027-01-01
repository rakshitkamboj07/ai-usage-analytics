
from functools import lru_cache
from typing import Any
from uuid import UUID

import jwt

from jwt import InvalidTokenError, PyJWKClient
from jwt.exceptions import PyJWKClientError
from jwt.exceptions import PyJWKClientConnectionError

from fastapi import Depends, HTTPException, status
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)

from app.core.config import settings


bearer_scheme = HTTPBearer(auto_error=False)

_MAX_TOKEN_LENGTH = 32768
_MAX_SCOPE_LENGTH = 256
_CLOCK_SKEW_SECONDS = 30


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing access token",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _authentication_unavailable() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Token verification temporarily unavailable",
    )


def _configuration_unavailable() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Authentication is not configured",
    )


def _is_valid_uuid(value: Any) -> bool:
    if not isinstance(value, str):
        return False

    try:
        parsed = UUID(value)

        return (
            parsed.int != 0
            and str(parsed) == value.lower()
        )

    except (ValueError, TypeError, AttributeError):
        return False


def _is_valid_scope(value: Any) -> bool:
    if (
        not isinstance(value, str)
        or not value
        or len(value) > _MAX_SCOPE_LENGTH
    ):
        return False

    # OAuth scope-token character restrictions.
    return all(
        ord(character) == 0x21
        or 0x23 <= ord(character) <= 0x5B
        or 0x5D <= ord(character) <= 0x7E
        for character in value
    )


def _validate_timestamp_claims(
    claims: dict[str, Any],
) -> None:

    for claim_name in ("iat", "nbf", "exp"):

        value = claims.get(claim_name)

        if (
            type(value) is not int
            or value <= 0
            or value > 253402300799
        ):
            raise _unauthorized()

    issued_at = claims["iat"]
    not_before = claims["nbf"]
    expires_at = claims["exp"]

    if (
        expires_at <= issued_at
        or expires_at <= not_before
    ):
        raise _unauthorized()


@lru_cache(maxsize=8)
def _jwks_client(tenant_id: str) -> PyJWKClient:

    url = (
        "https://login.microsoftonline.com/"
        f"{tenant_id}/discovery/v2.0/keys"
    )

    return PyJWKClient(
        url,
        cache_jwk_set=True,
        lifespan=300,
        timeout=5,
    )


def validate_access_token(
    token: str,
) -> dict[str, Any]:

    tenant_id = settings.AUTH_TENANT_ID
    audience = settings.AUTH_AUDIENCE
    required_scope = settings.AUTH_REQUIRED_SCOPE

    if (
        not _is_valid_uuid(tenant_id)
        or not isinstance(audience, str)
        or not audience.strip()
        or not _is_valid_scope(required_scope)
    ):
        raise _configuration_unavailable()

    allowed_client_ids = {
        client_id.strip().lower()
        for client_id in (
            settings.AUTH_ALLOWED_CLIENT_IDS or ""
        ).split(",")
        if client_id.strip()
    }

    if (
        not allowed_client_ids
        or not all(
            _is_valid_uuid(client_id)
            for client_id in allowed_client_ids
        )
    ):
        raise _configuration_unavailable()

    if (
        not isinstance(token, str)
        or not token
        or len(token) > _MAX_TOKEN_LENGTH
        or token.count(".") != 2
    ):
        raise _unauthorized()

    issuer = (
        "https://login.microsoftonline.com/"
        f"{tenant_id}/v2.0"
    )

    try:

        header = jwt.get_unverified_header(token)

        if header.get("alg") != "RS256":
            raise _unauthorized()

        key_id = header.get("kid")

        if (
            not isinstance(key_id, str)
            or not key_id
            or len(key_id) > 256
        ):
            raise _unauthorized()

        signing_key = _jwks_client(
            tenant_id
        ).get_signing_key_from_jwt(token)

        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=audience,
            issuer=issuer,
            leeway=_CLOCK_SKEW_SECONDS,
            options={
                "require": [
                    "exp",
                    "iat",
                    "nbf",
                    "iss",
                    "aud",
                    "tid",
                    "oid",
                    "azp",
                    "ver",
                    "scp",
                ],
                "strict_aud": True,
            },
        )

    except HTTPException:
        raise

    except PyJWKClientConnectionError:
        raise _authentication_unavailable() from None

    except PyJWKClientError:
        raise _unauthorized() from None

    except (
        InvalidTokenError,
        ValueError,
        TypeError,
        OverflowError,
    ):
        raise _unauthorized() from None

    except Exception:
        raise _authentication_unavailable() from None

    _validate_timestamp_claims(claims)

    if claims.get("tid") != tenant_id:
        raise _unauthorized()

    if claims.get("ver") != "2.0":
        raise _unauthorized()

    if claims.get("idtyp") == "app":
        raise _unauthorized()

    if not _is_valid_uuid(claims.get("oid")):
        raise _unauthorized()

    authorized_party = claims.get("azp")

    if (
        not _is_valid_uuid(authorized_party)
        or authorized_party.lower()
        not in allowed_client_ids
    ):
        raise _unauthorized()

    # Require a delegated user access token.
    scopes = claims.get("scp")

    if not isinstance(scopes, str):
        raise _unauthorized()

    scope_values = scopes.split(" ")

    if (
        not scope_values
        or not all(
            _is_valid_scope(scope)
            for scope in scope_values
        )
    ):
        raise _unauthorized()

    # Require the exact delegated permission.
    if required_scope not in scope_values:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Required delegated permission missing",
            headers={
                "WWW-Authenticate": (
                    'Bearer error="insufficient_scope"'
                ),
            },
        )

    return claims


def get_current_claims(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
) -> dict[str, Any]:

    if credentials is None:
        raise _unauthorized()

    if credentials.scheme.lower() != "bearer":
        raise _unauthorized()

    return validate_access_token(
        credentials.credentials
    )



# ============================================================
# Azure App Service Authentication Integration
# ============================================================
#
# The existing local and bearer authentication implementation
# remains available outside Azure SSO deployments.
#
# Azure authentication requires a verified administrator
# identity supplied through the existing Easy Auth guard.
#
# Existing authorization dependencies continue receiving
# tenant, object identifier and administrator role claims.
#
# ============================================================

from app.core.config import settings as _sso_settings


if _sso_settings.azure_sso_enabled:

    from fastapi import Depends as _SsoDepends

    from app.core.azure_admin import (

        require_azure_admin as _sso_admin,

    )

    from app.core.azure_identity import (

        AzureIdentity as _SsoIdentity,

    )


    def _azure_verified_claims(

        identity: _SsoIdentity = _SsoDepends(
            _sso_admin
        ),

    ) -> dict[str, object]:

        return {

            "tid": str(
                identity.tenant_id
            ),

            "oid": str(
                identity.object_id
            ),

            "roles": sorted(
                identity.roles
            ),

        }


    # Select the verified Azure identity provider before
    # downstream FastAPI dependencies are registered.

    get_current_claims = _azure_verified_claims




def require_analytics_reader(
    claims: dict[str, Any] = Depends(
        get_current_claims
    ),
) -> dict[str, Any]:

    roles = claims.get("roles", [])

    if (
        not isinstance(roles, list)
        or not all(
            isinstance(role, str)
            for role in roles
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    reader_role = settings.AUTH_READER_ROLE
    admin_role = settings.AUTH_ADMIN_ROLE

    if (
        not isinstance(reader_role, str)
        or not reader_role.strip()
        or not isinstance(admin_role, str)
        or not admin_role.strip()
        or reader_role == admin_role
    ):
        raise _configuration_unavailable()

    allowed_roles = {
        reader_role,
        admin_role,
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
