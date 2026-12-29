"""
AI Usage Pulse - GitHub Copilot App and Surface Usage API.
"""

from collections.abc import Callable
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)

from pydantic import ValidationError

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings

from app.db.session import get_db

from app.schemas.github_copilot_surfaces import (
    GitHubCopilotSurfacesDashboardResponse,
)

from app.services.github_copilot_surfaces_dashboard import (
    get_github_copilot_surfaces_dashboard,
    GitHubCopilotSurfacesDashboardError,
)


# ============================================================
# SECTION 01 - Private Response Headers
# ============================================================

PRIVATE_RESPONSE_HEADERS = {
    "Cache-Control": "private, no-store, max-age=0",
    "Pragma": "no-cache",
    "Expires": "0",
    "Vary": "Authorization, Origin",
}


# ============================================================
# SECTION 02 - Safe API Exceptions
# ============================================================

def _api_error(
    status_code: int,
    detail: str,
) -> HTTPException:

    return HTTPException(
        status_code=status_code,
        detail=detail,
        headers=PRIVATE_RESPONSE_HEADERS.copy(),
    )


# ============================================================
# SECTION 03 - Analytics Availability
# ============================================================

def _require_surface_availability() -> None:

    if settings.GITHUB_COPILOT_ENABLED is not True:

        raise _api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "GitHub Copilot integration is disabled.",
        )

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise _api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Analytics data release is unavailable.",
        )

    if not (
        settings.GITHUB_ENTERPRISE or ""
    ).strip():

        raise _api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "GitHub enterprise configuration unavailable.",
        )


# ============================================================
# SECTION 04 - Surface Router
# ============================================================

def build_github_copilot_surfaces_router(
    check_access: Callable[..., Any],
) -> APIRouter:

    if not callable(check_access):

        raise TypeError(
            "Administrator authorization is required."
        )

    router = APIRouter(
        prefix="/github-copilot",

        tags=[
            "GitHub Copilot - App and Surface Usage",
        ],

        dependencies=[
            Depends(check_access),
            Depends(_require_surface_availability),
        ],
    )

    # ========================================================
    # SECTION 05 - Surface Dashboard Endpoint
    # ========================================================

    @router.get(
        "/surfaces",

        response_model=(
            GitHubCopilotSurfacesDashboardResponse
        ),

        status_code=status.HTTP_200_OK,

        summary="GitHub Copilot App and Surface Usage",
    )
    def github_copilot_surfaces_dashboard(
        request: Request,
        response: Response,
        db: Session = Depends(get_db),
    ) -> GitHubCopilotSurfacesDashboardResponse:

        for name, value in PRIVATE_RESPONSE_HEADERS.items():

            response.headers[name] = value

        if request.query_params:

            raise _api_error(
                422,
                "Unexpected dashboard parameters.",
            )

        try:

            data = get_github_copilot_surfaces_dashboard(
                db
            )

            return (
                GitHubCopilotSurfacesDashboardResponse
                .model_validate(data)
            )

        except ValidationError:

            raise _api_error(
                status.HTTP_500_INTERNAL_SERVER_ERROR,
                "Invalid GitHub surface analytics response.",
            ) from None

        except (SQLAlchemyError, GitHubCopilotSurfacesDashboardError,):

            raise _api_error(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "GitHub surface analytics are unavailable.",
            ) from None

    return router
