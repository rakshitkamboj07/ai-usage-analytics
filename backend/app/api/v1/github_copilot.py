
"""
AI Usage Pulse - GitHub Copilot API

Provides:
- Enterprise GitHub Copilot overview
- License inventory analytics
- User engagement analytics
- Feature adoption
- Code productivity
- Historical usage trends
- Surface analytics
- Client-wise token consumption
- Model-wise token consumption
- Daily token usage
- Data quality information

Security:
- Administrator authorization required.
- Analytics release approval required.
- GitHub integration must be enabled.
- No individual employee identities exposed.
- No external GitHub API requests.
- No database modifications.
"""

from collections.abc import Callable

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

from app.core.config import settings

from app.db.session import get_db

from app.schemas.github_copilot import (
    GitHubCopilotDashboardResponse,
)

from app.schemas.github_copilot_surfaces import (
    GitHubCopilotSurfacesDashboardResponse,
    validate_surfaces_dashboard_response,
)

from app.services.github_copilot_dashboard import (
    DashboardDataError,
    get_github_copilot_dashboard,
)

from app.services.github_copilot_surfaces_dashboard import (
    GitHubCopilotSurfacesDashboardError,
    get_github_copilot_surfaces_dashboard,
)


# ============================================================
# SECTION 01 - Secure Response Headers
# ============================================================

SECURE_RESPONSE_HEADERS = {

    "Cache-Control":
        "private, no-store, max-age=0",

    "Pragma":
        "no-cache",

    "X-Content-Type-Options":
        "nosniff",
}


# ============================================================
# SECTION 02 - GitHub Copilot Availability
# ============================================================

def require_github_copilot_availability() -> None:

    """
    Verify GitHub integration configuration and
    analytics privacy release approval.
    """

    if settings.GITHUB_COPILOT_ENABLED is not True:

        raise HTTPException(
            status_code=(
                status.HTTP_503_SERVICE_UNAVAILABLE
            ),
            detail=(
                "GitHub Copilot analytics are unavailable."
            ),
            headers=SECURE_RESPONSE_HEADERS.copy(),
        )

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise HTTPException(
            status_code=(
                status.HTTP_503_SERVICE_UNAVAILABLE
            ),
            detail=(
                "Analytics data release is unavailable."
            ),
            headers=SECURE_RESPONSE_HEADERS.copy(),
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if not enterprise:

        raise HTTPException(
            status_code=(
                status.HTTP_503_SERVICE_UNAVAILABLE
            ),
            detail=(
                "GitHub enterprise configuration "
                "is unavailable."
            ),
            headers=SECURE_RESPONSE_HEADERS.copy(),
        )


# ============================================================
# SECTION 03 - Overview Response Validation
# ============================================================

def validate_dashboard_response(
    payload: dict,
) -> GitHubCopilotDashboardResponse:

    dashboard = (
        GitHubCopilotDashboardResponse.model_validate(
            payload
        )
    )

    configured_enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if dashboard.enterprise != configured_enterprise:

        raise DashboardDataError(
            "GitHub enterprise identity mismatch."
        )

    return dashboard


# ============================================================
# SECTION 04 - Surface Response Validation
# ============================================================

def validate_surface_response(
    payload: dict,
) -> GitHubCopilotSurfacesDashboardResponse:

    dashboard = validate_surfaces_dashboard_response(
        payload
    )

    configured_enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if dashboard.enterprise != configured_enterprise:

        raise GitHubCopilotSurfacesDashboardError(
            "GitHub enterprise identity mismatch."
        )

    return dashboard


# ============================================================
# SECTION 05 - GitHub Copilot Router Factory
# ============================================================

def build_github_copilot_router(
    check_access: Callable,
) -> APIRouter:

    """
    Create the GitHub Copilot API router.

    Production:
        Supply the production administrator dependency.

    Local preview:
        Supply the verified administrator preview dependency.

    Authorization is enforced before retrieving analytics.
    """

    if not callable(check_access):

        raise TypeError(
            "A valid GitHub authorization dependency "
            "is required."
        )

    router = APIRouter(

        prefix="/github-copilot",

        tags=[
            "GitHub Copilot",
        ],

        dependencies=[

            Depends(check_access),

            Depends(
                require_github_copilot_availability
            ),
        ],
    )


    # ========================================================
    # SECTION 06 - GitHub Copilot Overview Endpoint
    # ========================================================

    @router.get(

        "/overview",

        response_model=GitHubCopilotDashboardResponse,

        status_code=status.HTTP_200_OK,

        summary="GitHub Copilot dashboard overview",

        description=(
            "Retrieve the latest synchronized GitHub "
            "Copilot enterprise dashboard, including "
            "license inventory, user engagement, "
            "feature adoption, productivity metrics "
            "and daily usage trends."
        ),

        responses={

            401: {
                "description":
                    "Authentication required.",
            },

            403: {
                "description":
                    "Administrator access required.",
            },

            503: {
                "description":
                    "GitHub Copilot analytics unavailable.",
            },
        },
    )
    def github_copilot_overview(

        response: Response,

        db: Session = Depends(get_db),

    ) -> GitHubCopilotDashboardResponse:

        for header, value in (
            SECURE_RESPONSE_HEADERS.items()
        ):

            response.headers[header] = value

        try:

            payload = get_github_copilot_dashboard(
                db
            )

            dashboard = validate_dashboard_response(
                payload
            )

            return dashboard

        except (
            DashboardDataError,
            ValidationError,
        ):

            raise HTTPException(

                status_code=(
                    status.HTTP_503_SERVICE_UNAVAILABLE
                ),

                detail=(
                    "GitHub Copilot analytics are "
                    "temporarily unavailable."
                ),

                headers=SECURE_RESPONSE_HEADERS.copy(),

            ) from None

        except SQLAlchemyError:

            raise HTTPException(

                status_code=(
                    status.HTTP_503_SERVICE_UNAVAILABLE
                ),

                detail=(
                    "GitHub Copilot data is "
                    "temporarily unavailable."
                ),

                headers=SECURE_RESPONSE_HEADERS.copy(),

            ) from None


    # ========================================================
    # SECTION 07 - Surface and Token Analytics Endpoint
    # ========================================================

    @router.get(

        "/surfaces",

        response_model=(
            GitHubCopilotSurfacesDashboardResponse
        ),

        status_code=status.HTTP_200_OK,

        summary=(
            "GitHub Copilot surface and token analytics"
        ),

        description=(
            "Retrieve synchronized GitHub Copilot "
            "surface analytics, token consumption KPIs, "
            "client-wise usage, model-wise usage, "
            "daily token trends, IDE usage, language "
            "usage, feature usage, plugins, skills, "
            "MCP and reporting data quality."
        ),

        responses={

            401: {
                "description":
                    "Authentication required.",
            },

            403: {
                "description":
                    "Administrator access required.",
            },

            503: {
                "description":
                    "GitHub Copilot surface analytics "
                    "unavailable.",
            },
        },
    )
    def github_copilot_surfaces(

        response: Response,

        db: Session = Depends(get_db),

    ) -> GitHubCopilotSurfacesDashboardResponse:

        # ----------------------------------------------------
        # Response security
        # ----------------------------------------------------

        for header, value in (
            SECURE_RESPONSE_HEADERS.items()
        ):

            response.headers[header] = value

        try:

            # ------------------------------------------------
            # Retrieve synchronized PostgreSQL analytics
            # ------------------------------------------------

            payload = (
                get_github_copilot_surfaces_dashboard(
                    db
                )
            )

            # ------------------------------------------------
            # Validate response and enterprise identity
            # ------------------------------------------------

            dashboard = validate_surface_response(
                payload
            )

            return dashboard

        # ----------------------------------------------------
        # Analytics integrity errors
        # ----------------------------------------------------

        except (
            GitHubCopilotSurfacesDashboardError,
            ValidationError,
        ):

            raise HTTPException(

                status_code=(
                    status.HTTP_503_SERVICE_UNAVAILABLE
                ),

                detail=(
                    "GitHub Copilot surface analytics "
                    "are temporarily unavailable."
                ),

                headers=SECURE_RESPONSE_HEADERS.copy(),

            ) from None

        # ----------------------------------------------------
        # Database availability errors
        # ----------------------------------------------------

        except SQLAlchemyError:

            raise HTTPException(

                status_code=(
                    status.HTTP_503_SERVICE_UNAVAILABLE
                ),

                detail=(
                    "GitHub Copilot surface data "
                    "is temporarily unavailable."
                ),

                headers=SECURE_RESPONSE_HEADERS.copy(),

            ) from None


    # ========================================================
    # SECTION 08 - Return Registered Router
    # ========================================================

    return router
