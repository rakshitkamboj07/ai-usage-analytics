"""
AI Usage Pulse - Administration API.

Provides administrator access verification and
read-only operational monitoring.

All endpoints require administrator authorization.
"""

from __future__ import annotations

import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    status,
)

from pydantic import ValidationError

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.security import (
    require_analytics_admin,
)

from app.db.session import (
    get_db,
)

from app.schemas.admin import (
    AdminOverview,
)

from app.services.admin import (
    get_admin_overview,
)


# ============================================================
# SECTION 01 - Application Logger
# ============================================================

logger = logging.getLogger(__name__)


# ============================================================
# SECTION 02 - Administration Router
#
# Administrator authorization is mandatory for every
# endpoint registered through this router.
# ============================================================

router = APIRouter(

    prefix="/admin",

    tags=[
        "Administration",
    ],

    dependencies=[
        Depends(require_analytics_admin),
    ],

)


# ============================================================
# SECTION 03 - Response Cache Protection
# ============================================================

def _set_no_store_headers(
    response: Response,
) -> None:

    response.headers[
        "Cache-Control"
    ] = "no-store"

    response.headers[
        "Pragma"
    ] = "no-cache"


# ============================================================
# SECTION 04 - Controlled Error Responses
# ============================================================

def _admin_unavailable() -> HTTPException:

    return HTTPException(

        status_code=(
            status.HTTP_503_SERVICE_UNAVAILABLE
        ),

        detail=(
            "Administration overview is "
            "temporarily unavailable."
        ),

        headers={

            "Cache-Control": "no-store",

            "Pragma": "no-cache",

        },

    )


# ============================================================
# SECTION 05 - Administrator Access Verification
#
# GET /api/v1/admin/access
# ============================================================

@router.get(

    "/access",

    response_model=dict[str, bool],

    summary="Verify administrator access",

    description=(
        "Confirm that the authenticated user "
        "has administrator authorization."
    ),

    responses={

        401: {
            "description": "Authentication required.",
        },

        403: {
            "description": "Administrator access required.",
        },

    },

)
def get_admin_access(

    response: Response,

) -> dict[str, bool]:

    """
    Confirm administrator authorization.

    Does not expose employee identity, token claims
    or internal application configuration.
    """

    _set_no_store_headers(
        response
    )

    return {

        "is_admin": True,

    }


# ============================================================
# SECTION 06 - Administration Overview
#
# GET /api/v1/admin/overview
#
# Provides:
# - Database connectivity
# - Live synchronization statistics
# - Last 24-hour synchronization statistics
# - Successful and failed executions
# - Interrupted executions
# - Synchronization performance
# - Dataset freshness
# - Recent synchronization history
#
# No synchronization is initiated by this endpoint.
# ============================================================

@router.get(

    "/overview",

    response_model=AdminOverview,

    summary="Retrieve administration overview",

    description=(
        "Retrieve validated operational monitoring "
        "statistics, synchronization performance, "
        "dataset freshness and recent execution history."
    ),

    responses={

        401: {
            "description": "Authentication required.",
        },

        403: {
            "description": "Administrator access required.",
        },

        503: {
            "description": (
                "Administration analytics are unavailable."
            ),
        },

    },

)
def admin_overview(

    response: Response,

    db: Session = Depends(get_db),

) -> AdminOverview:

    """
    Retrieve the read-only administration overview.

    Administrator authorization is enforced by
    the router dependency.

    Analytics privacy release approval is enforced
    by the administration service.
    """

    _set_no_store_headers(
        response
    )

    try:

        return get_admin_overview(
            db
        )

    except PermissionError:

        logger.warning(
            "Administration overview blocked by "
            "analytics release controls."
        )

        raise HTTPException(

            status_code=(
                status.HTTP_503_SERVICE_UNAVAILABLE
            ),

            detail=(
                "Administration analytics are unavailable."
            ),

            headers={

                "Cache-Control": "no-store",

                "Pragma": "no-cache",

            },

        ) from None

    except SQLAlchemyError:

        logger.error(
            "Administration overview database "
            "operation failed."
        )

        raise _admin_unavailable() from None

    except ValidationError:

        logger.error(
            "Administration overview response "
            "validation failed."
        )

        raise _admin_unavailable() from None

    except ValueError:

        logger.error(
            "Administration overview contains "
            "inconsistent operational data."
        )

        raise _admin_unavailable() from None

    except RuntimeError:

        logger.error(
            "Administration overview operational "
            "verification failed."
        )

        raise _admin_unavailable() from None


# ============================================================
# SECURITY AND IMPLEMENTATION NOTES
# ============================================================
#
# - Administrator authorization required.
# - Existing Entra ID authorization dependencies reused.
# - Analytics release approval enforced by the service.
# - Existing PostgreSQL database session reused.
# - Read-only administration endpoints.
# - No additional Microsoft Graph requests.
# - No synchronization execution.
# - No database schema modifications.
# - No employee-level information returned.
# - No credentials or access tokens returned.
# - No raw database exceptions exposed.
# - No permanent storage of operational counters.
# - No automatic conversion of unavailable metrics to zero.
# - Response caching disabled for successful responses
#   and controlled service errors.
# - Local preview authorization remains independent.
#
# ============================================================