"""Administrator authorization for Microsoft Entra SSO.

The authenticated identity is supplied by Azure App Service
Easy Auth and validated by the Azure identity dependency.

Only the exact Analytics.Admin application role is accepted.

This module does not expose additional API endpoints.
"""

# ============================================================
# SECTION 01 - Imports
# ============================================================

from fastapi import (

    Depends,

    HTTPException,

    Request,

)

from app.core.azure_identity import (

    AzureIdentity,

    require_azure_identity,

)

from app.core.config import settings


# ============================================================
# SECTION 02 - Approved Administrator Role
# ============================================================

ADMIN_ROLE = "Analytics.Admin"


# ============================================================
# SECTION 03 - Require Azure Administrator Access
# ============================================================

def require_azure_admin(

    request: Request,

    identity: AzureIdentity = Depends(
        require_azure_identity
    ),

) -> AzureIdentity:

    # --------------------------------------------------------
    # Verify Deployment Authentication Configuration
    # --------------------------------------------------------

    if (

        not settings.azure_sso_enabled

        or settings.AUTH_ADMIN_ROLE != ADMIN_ROLE

    ):

        raise HTTPException(

            status_code=503,

            detail="SSO configuration unavailable.",

            headers={

                "Cache-Control": "no-store",

            },

        )


    # --------------------------------------------------------
    # Require Exact Administrator Application Role
    # --------------------------------------------------------

    if ADMIN_ROLE not in identity.roles:

        raise HTTPException(

            status_code=403,

            detail="Administrator access required.",

            headers={

                "Cache-Control": "no-store",

            },

        )


    # --------------------------------------------------------
    # Store Verified Identity for Current Request
    # --------------------------------------------------------

    request.state.azure_identity = identity


    # --------------------------------------------------------
    # Return Authorized Administrator Identity
    # --------------------------------------------------------

    return identity


# ============================================================
# IMPLEMENTATION NOTES
# ============================================================
#
# - Requires a verified Azure identity.
# - Accepts the exact Analytics.Admin application role.
# - Rejects reader-only identities.
# - Rejects missing role assignments.
# - Does not grant privileges based on email addresses.
# - Does not grant privileges based on frontend parameters.
# - Does not perform additional Microsoft Graph requests.
# - Does not expose new authentication endpoints.
# - Does not modify local administrator authentication.
#
# ============================================================