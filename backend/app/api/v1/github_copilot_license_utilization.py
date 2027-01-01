"""
GitHub Copilot License Utilization API.

Provides administrator-authorized access to synchronized
GitHub Copilot license utilization analytics.

Includes:
- License utilization KPIs
- License assignment inventory
- Developer activity distributions
- License inactivity analysis
- License age analysis
- Scheduled cancellations
- Developer license details
- Utilization insights
- Reporting data quality

The endpoint reads synchronized database snapshots.

No direct GitHub API requests are performed.
"""

from __future__ import annotations

import logging

from collections.abc import Callable
from typing import Any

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

from app.db.session import get_db

from app.schemas.github_copilot_license_utilization import (
    GitHubCopilotLicenseUtilizationResponse,
)

from app.services.github_copilot_license_utilization import (
    GitHubLicenseUtilizationError,
    GitHubLicenseUtilizationValidationError,
    get_github_copilot_license_utilization,
)

from app.services.github_copilot_users_dashboard import (
    GitHubUsersDashboardError,
    GitHubUsersDashboardValidationError,
)


# ============================================================
# 01 - Logging
# ============================================================


logger = logging.getLogger(__name__)


# ============================================================
# 02 - API Constants
# ============================================================


GITHUB_COPILOT_PREFIX = "/github-copilot"

LICENSE_UTILIZATION_ENDPOINT = "/license-utilization"

LICENSE_UTILIZATION_TAG = (
    "GitHub Copilot License Utilization"
)


# ============================================================
# 03 - Response Security Headers
# ============================================================


def _security_headers() -> dict[str, str]:

    return {

        "Cache-Control": (
            "private, no-store, no-cache, "
            "max-age=0, must-revalidate"
        ),

        "Pragma": "no-cache",

        "Expires": "0",

        "X-Content-Type-Options": "nosniff",

        "Vary": "Authorization",
    }


def _apply_security_headers(
    response: Response,
) -> None:

    for name, value in _security_headers().items():

        response.headers[name] = value


# ============================================================
# 04 - Safe API Error Handling
# ============================================================


def _service_unavailable(
    detail: str,
) -> HTTPException:

    return HTTPException(

        status_code=(
            status.HTTP_503_SERVICE_UNAVAILABLE
        ),

        detail=detail,

        headers=_security_headers(),
    )


def _internal_error() -> HTTPException:

    return HTTPException(

        status_code=(
            status.HTTP_500_INTERNAL_SERVER_ERROR
        ),

        detail=(
            "GitHub Copilot license utilization "
            "could not be retrieved."
        ),

        headers=_security_headers(),
    )


# ============================================================
# 05 - Dashboard Retrieval and Response Validation
# ============================================================


def _load_license_dashboard(
    db: Session,
) -> GitHubCopilotLicenseUtilizationResponse:

    try:

        dashboard = (
            get_github_copilot_license_utilization(
                db
            )
        )

        return (
            GitHubCopilotLicenseUtilizationResponse
            .model_validate(dashboard)
        )

    except HTTPException:

        raise

    except (
        GitHubUsersDashboardError,
        GitHubUsersDashboardValidationError,
    ):

        logger.warning(
            "GitHub enterprise configuration "
            "is unavailable for license utilization."
        )

        raise _service_unavailable(
            "GitHub Copilot enterprise configuration "
            "is unavailable."
        ) from None

    except GitHubLicenseUtilizationError:

        logger.warning(
            "GitHub Copilot license utilization "
            "service is unavailable."
        )

        raise _service_unavailable(
            "GitHub Copilot license inventory "
            "is temporarily unavailable. "
            "Verify that synchronization has completed."
        ) from None

    except GitHubLicenseUtilizationValidationError:

        logger.warning(
            "GitHub Copilot synchronized license "
            "inventory failed consistency validation."
        )

        raise _service_unavailable(
            "GitHub Copilot license data is incomplete "
            "or inconsistent."
        ) from None

    except ValidationError as exc:

        logger.error(
            "GitHub Copilot license response "
            "failed schema validation. Error count: %d",
            exc.error_count(),
        )

        raise _internal_error() from None

    except SQLAlchemyError:

        logger.error(
            "Database access failed while retrieving "
            "GitHub Copilot license utilization."
        )

        raise _service_unavailable(
            "GitHub Copilot license analytics "
            "database is temporarily unavailable."
        ) from None

    except Exception as exc:

        logger.error(
            "Unexpected GitHub Copilot license "
            "utilization failure. Exception type: %s",
            type(exc).__name__,
        )

        raise _internal_error() from None


# ============================================================
# 06 - Administrator-Protected Router Factory
# ============================================================


def build_github_copilot_license_utilization_router(
    require_access: Callable[..., Any],
) -> APIRouter:

    """
    Build the GitHub Copilot license utilization router.

    Production authorization:
        require_analytics_admin

    Local preview authorization:
        require_admin_overview_preview_access

    The caller must provide the appropriate authorization
    dependency for its environment.
    """

    if not callable(require_access):

        raise TypeError(
            "A valid administrator authorization "
            "dependency is required."
        )

    router = APIRouter(

        prefix=GITHUB_COPILOT_PREFIX,

        tags=[
            LICENSE_UTILIZATION_TAG,
        ],

        dependencies=[
            Depends(require_access),
        ],
    )

    # ========================================================
    # 07 - License Utilization Dashboard Endpoint
    # ========================================================

    @router.get(

        LICENSE_UTILIZATION_ENDPOINT,

        response_model=(
            GitHubCopilotLicenseUtilizationResponse
        ),

        status_code=status.HTTP_200_OK,

        summary=(
            "Get GitHub Copilot license utilization"
        ),

        description=(
            "Retrieve administrator-authorized GitHub "
            "Copilot license utilization analytics from "
            "the latest synchronized enterprise and "
            "developer snapshots."
        ),

        response_description=(
            "Validated GitHub Copilot license "
            "utilization dashboard."
        ),

        responses={

            401: {
                "description": (
                    "Authentication required."
                ),
            },

            403: {
                "description": (
                    "Administrator authorization required."
                ),
            },

            500: {
                "description": (
                    "License analytics response "
                    "could not be validated."
                ),
            },

            503: {
                "description": (
                    "License analytics data or database "
                    "is temporarily unavailable."
                ),
            },
        },
    )
    def get_license_utilization_dashboard(

        response: Response,

        db: Session = Depends(get_db),

    ) -> GitHubCopilotLicenseUtilizationResponse:

        """
        Retrieve the latest synchronized license dashboard.

        A missing enterprise snapshot returns a validated
        empty dashboard with data_available set to False.

        Inconsistent enterprise and developer snapshots
        return a service unavailable response.
        """

        _apply_security_headers(response)

        return _load_license_dashboard(db)

    return router


# ============================================================
# 08 - Public Exports
# ============================================================


__all__ = [
    "build_github_copilot_license_utilization_router",
]