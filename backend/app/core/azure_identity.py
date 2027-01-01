"""Identity supplied by Azure App Service Easy Auth.

This module consumes authenticated platform identity claims.

It does not expose public API endpoints or perform
Microsoft Graph requests.

The Azure deployment must enforce Easy Auth and prevent
direct access that bypasses the authentication layer.
"""

# ============================================================
# SECTION 01 - Imports
# ============================================================

import base64
import binascii
import json
import os

from dataclasses import dataclass

from uuid import UUID

from fastapi import HTTPException, Request


# ============================================================
# SECTION 02 - Microsoft Entra Claim Names
# ============================================================

TENANT = (
    "http://schemas.microsoft.com/identity/claims/tenantid"
)

OBJECT = (
    "http://schemas.microsoft.com/identity/claims/objectidentifier"
)

ROLE = (
    "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"
)


# ============================================================
# SECTION 03 - Verified Azure Identity
# ============================================================

@dataclass(frozen=True, slots=True)
class AzureIdentity:

    tenant_id: UUID

    object_id: UUID

    roles: frozenset[str]


# ============================================================
# SECTION 04 - Authentication Failure Handling
# ============================================================

def _deny(status: int = 401):

    raise HTTPException(

        status_code=status,

        detail="SSO access denied.",

        headers={

            "Cache-Control": "no-store",

        },

    )


# ============================================================
# SECTION 05 - Validate Single Identity Claim
# ============================================================

def _single(items):

    values = set(items)

    if (

        len(values) != 1

        or not all(values)

    ):

        raise ValueError

    return values.pop()


# ============================================================
# SECTION 06 - Azure App Service Identity Verification
# ============================================================

def _verify(

    request: Request,

    config,

) -> AzureIdentity:

    # --------------------------------------------------------
    # Restrict Identity Processing to Trusted Azure Deployment
    # --------------------------------------------------------

    if not (

        config.azure_sso_enabled

        and os.getenv("WEBSITE_SITE_NAME")

        and os.getenv("WEBSITE_INSTANCE_ID")

        and os.getenv("EASY_AUTH_TRUSTED") == "true"

    ):

        _deny(503)


    # --------------------------------------------------------
    # Validate Required Platform Headers
    # --------------------------------------------------------

    def header(name):

        values = request.headers.getlist(name)

        if (

            len(values) != 1

            or not values[0]

        ):

            _deny()

        return values[0]


    # --------------------------------------------------------
    # Require Microsoft Entra Identity Provider
    # --------------------------------------------------------

    if header("x-ms-client-principal-idp") != "aad":

        _deny()


    # --------------------------------------------------------
    # Read Azure Authenticated Principal
    # --------------------------------------------------------

    encoded = header(
        "x-ms-client-principal"
    )

    if len(encoded) > 65536:

        _deny()


    # --------------------------------------------------------
    # Decode and Validate Identity Structure
    # --------------------------------------------------------

    try:

        data = json.loads(

            base64.b64decode(

                encoded,

                validate=True,

            ).decode("utf-8")

        )

        if (

            not isinstance(data, dict)

            or data.get("auth_typ") != "aad"

        ):

            _deny()

        claims = data["claims"]

        if (

            not isinstance(claims, list)

            or len(claims) > 512

        ):

            _deny()


        # ----------------------------------------------------
        # Normalize Microsoft Entra Claims
        # ----------------------------------------------------

        fields = {}

        for item in claims:

            if not isinstance(item, dict):

                _deny()

            key = item["typ"]

            value = item["val"]

            if (

                not isinstance(key, str)

                or not isinstance(value, str)

            ):

                _deny()

            fields.setdefault(
                key,
                [],
            ).append(value)


        def values(*keys):

            return [

                value

                for key in keys

                for value in fields.get(key, [])

            ]


        # ----------------------------------------------------
        # Verify Microsoft Tenant and User Object ID
        # ----------------------------------------------------

        tenant = UUID(

            _single(

                values(

                    "tid",

                    TENANT,

                )

            )

        )

        oid = UUID(

            _single(

                values(

                    "oid",

                    OBJECT,

                )

            )

        )

        if (

            not oid.int

            or str(tenant)
            != str(config.AUTH_TENANT_ID).lower()

        ):

            _deny(403)


        # ----------------------------------------------------
        # Reject Explicit Application-Only Identities
        # ----------------------------------------------------

        if "app" in values("idtyp"):

            _deny(403)


        # ----------------------------------------------------
        # Verify Audience When Supplied by Easy Auth
        # ----------------------------------------------------

        if "aud" in fields:

            client = str(
                config.SSO_CLIENT_ID
            )

            if _single(fields["aud"]) not in (

                client,

                "api://" + client,

            ):

                _deny(403)


        # ----------------------------------------------------
        # Verify Issuer When Supplied by Easy Auth
        # ----------------------------------------------------

        if (

            "iss" in fields

            and _single(fields["iss"]) not in (

                f"https://login.microsoftonline.com/{tenant}/v2.0",

                f"https://sts.windows.net/{tenant}/",

            )

        ):

            _deny(403)


        # ----------------------------------------------------
        # Extract Assigned Application Roles
        # ----------------------------------------------------

        roles = frozenset(

            values(

                "roles",

                ROLE,

            )

        )


        # ----------------------------------------------------
        # Return Verified Identity
        # ----------------------------------------------------

        return AzureIdentity(

            tenant_id=tenant,

            object_id=oid,

            roles=roles,

        )


    except (

        ValueError,

        KeyError,

        TypeError,

        binascii.Error,

        RecursionError,

    ):

        _deny()


# ============================================================
# SECTION 07 - FastAPI Authentication Dependency
# ============================================================

def require_azure_identity(

    request: Request,

) -> AzureIdentity:

    from app.core.config import settings

    return _verify(

        request,

        settings,

    )


# ============================================================
# IMPLEMENTATION NOTES
# ============================================================
#
# - Azure App Service Easy Auth handles authentication.
# - Backend validates the supplied identity structure.
# - Microsoft tenant membership is required.
# - Microsoft user object ID is required.
# - Application roles are extracted from trusted claims.
# - Administrator authorization is enforced separately.
# - No Microsoft Graph requests are performed.
# - No authentication secrets are returned.
# - No frontend authentication configuration is required.
# - Local development authentication remains independent.
#
# ============================================================