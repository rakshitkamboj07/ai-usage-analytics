"""
AI Usage Pulse - GitHub Copilot Users and Activity API.

Provides:

- Developer analytics dashboard
- Developer activity rankings
- AI credit consumption
- Coding productivity
- Searchable developer directory
- Activity and license filters
- Pagination and sorting
- Individual developer profiles
- Daily usage history

Data is retrieved exclusively from synchronized
PostgreSQL records.

Administrator authorization is supplied by the
production or local preview router registration.
"""

from __future__ import annotations

from typing import (
    Any,
    Callable,
    Literal,
)

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
    Request,
    Response,
    status,
)

from pydantic import ValidationError

from sqlalchemy.exc import SQLAlchemyError

from sqlalchemy.orm import Session

from app.core.config import settings

from app.db.session import get_db

from app.schemas.github_copilot_users import (

    GitHubCopilotUsersDashboardResponse,

    GitHubCopilotDeveloperProfileResponse,

)

from app.services.github_copilot_users_dashboard import (

    GitHubUsersDashboardError,

    GitHubUsersDashboardValidationError,

    get_github_copilot_users_dashboard,

    get_github_copilot_developer_profile,

)


# ============================================================
# SECTION 01 - API Configuration
# ============================================================

DEFAULT_PAGE_SIZE = 10

MAX_PAGE_SIZE = 100

MAX_PAGE_NUMBER = 100_000

MAX_SEARCH_LENGTH = 100

MAX_GITHUB_USER_ID = 9_223_372_036_854_775_807


# ============================================================
# SECTION 02 - Allowed Request Parameters
# ============================================================

DeveloperActivityFilter = Literal[

    "all",

    "active",

    "no_observed_activity",

    "no_usage_records",

    "insufficient_telemetry",

]


DeveloperLicenseFilter = Literal[

    "all",

    "assigned",

    "unassigned",

]


DeveloperSortField = Literal[

    "github_login",

    "active_days",

    "ai_credits_used",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "lines_added",

    "last_observed_activity",

    "license_last_activity_at",

]


DeveloperSortDirection = Literal[

    "asc",

    "desc",

]


ALLOWED_DASHBOARD_PARAMETERS = frozenset({

    "search",

    "activity_status",

    "license_status",

    "sort_by",

    "sort_direction",

    "page",

    "page_size",

})


# ============================================================
# SECTION 03 - Protected Response Headers
# ============================================================

PRIVATE_RESPONSE_HEADERS = {

    "Cache-Control":
        "private, no-store, max-age=0",

    "Pragma":
        "no-cache",

    "Expires":
        "0",

    "X-Content-Type-Options":
        "nosniff",

}


def _apply_private_headers(

    response: Response,

) -> None:

    for name, value in PRIVATE_RESPONSE_HEADERS.items():

        response.headers[name] = value


# ============================================================
# SECTION 04 - Safe API Exceptions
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
# SECTION 05 - GitHub Analytics Availability
# ============================================================

def _require_github_users_availability() -> None:

    """
    Verify GitHub integration and analytics
    privacy release approval.

    Dashboard reads remain independent of the
    live synchronization schedule.
    """

    if settings.GITHUB_COPILOT_ENABLED is not True:

        raise _api_error(

            status.HTTP_503_SERVICE_UNAVAILABLE,

            "GitHub Copilot analytics are unavailable.",

        )

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise _api_error(

            status.HTTP_503_SERVICE_UNAVAILABLE,

            "Analytics data release is unavailable.",

        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if not enterprise:

        raise _api_error(

            status.HTTP_503_SERVICE_UNAVAILABLE,

            "GitHub enterprise configuration is unavailable.",

        )


# ============================================================
# SECTION 06 - Dashboard Query Parameter Protection
# ============================================================

def _validate_dashboard_parameters(

    request: Request,

) -> None:

    """
    Reject unsupported and duplicate query parameters.
    """

    seen: set[str] = set()

    for name, value in request.query_params.multi_items():

        if name not in ALLOWED_DASHBOARD_PARAMETERS:

            raise _api_error(

                status.HTTP_422_UNPROCESSABLE_CONTENT,

                "Unsupported dashboard query parameter.",

            )

        if name in seen:

            raise _api_error(

                status.HTTP_422_UNPROCESSABLE_CONTENT,

                "Duplicate dashboard query parameter.",

            )

        seen.add(name)

        if name == "search":

            if len(value) > MAX_SEARCH_LENGTH:

                raise _api_error(

                    status.HTTP_422_UNPROCESSABLE_CONTENT,

                    "Developer search is too long.",

                )

            if any(

                ord(character) < 32

                for character in value

            ):

                raise _api_error(

                    status.HTTP_422_UNPROCESSABLE_CONTENT,

                    "Invalid developer search.",

                )


# ============================================================
# SECTION 07 - Developer Profile Parameter Protection
# ============================================================

def _validate_profile_parameters(

    request: Request,

) -> None:

    """
    Individual developer profiles do not accept
    additional query parameters.
    """

    if request.query_params:

        raise _api_error(

            status.HTTP_422_UNPROCESSABLE_CONTENT,

            "Developer profile query parameters are unsupported.",

        )


# ============================================================
# SECTION 08 - Dashboard Response Validation
# ============================================================

def _validate_dashboard_response(

    data: dict[str, Any],

) -> GitHubCopilotUsersDashboardResponse:

    try:

        return (

            GitHubCopilotUsersDashboardResponse
            .model_validate(data)

        )

    except ValidationError:

        raise _api_error(

            status.HTTP_503_SERVICE_UNAVAILABLE,

            "GitHub developer analytics validation failed.",

        ) from None


# ============================================================
# SECTION 09 - Developer Profile Response Validation
# ============================================================

def _validate_profile_response(

    data: dict[str, Any],

) -> GitHubCopilotDeveloperProfileResponse:

    try:

        return (

            GitHubCopilotDeveloperProfileResponse
            .model_validate(data)

        )

    except ValidationError:

        raise _api_error(

            status.HTTP_503_SERVICE_UNAVAILABLE,

            "GitHub developer profile validation failed.",

        ) from None


# ============================================================
# SECTION 10 - GitHub Users Router Factory
# ============================================================

def build_github_copilot_users_router(

    check_access: Callable[..., Any],

) -> APIRouter:

    """
    Create the GitHub Copilot Users and Activity router.

    Production authentication and local preview
    authentication are supplied independently.

    A valid administrator authorization dependency
    must be provided by the caller.
    """

    if not callable(check_access):

        raise TypeError(

            "GitHub developer authorization "
            "dependency is required."

        )

    router = APIRouter(

        prefix="/github-copilot",

        tags=[

            "GitHub Copilot - Users and Activity",

        ],

        dependencies=[

            Depends(check_access),

            Depends(
                _require_github_users_availability
            ),

        ],

    )

    # ========================================================
    # SECTION 11 - Users and Activity Dashboard Endpoint
    # ========================================================

    @router.get(

        "/users",

        response_model=(
            GitHubCopilotUsersDashboardResponse
        ),

        status_code=status.HTTP_200_OK,

        summary=(
            "GitHub Copilot users and activity dashboard"
        ),

        description=(
            "Retrieve synchronized developer analytics, "
            "license assignments, engagement rankings, "
            "AI credit usage, productivity metrics, "
            "searchable developer records and daily activity."
        ),

        responses={

            401: {

                "description":
                    "Authentication required.",

            },

            403: {

                "description":
                    "Administrator authorization required.",

            },

            422: {

                "description":
                    "Invalid developer dashboard parameters.",

            },

            503: {

                "description":
                    "Developer analytics unavailable.",

            },

        },

    )
    def github_copilot_users_dashboard(

        request: Request,

        response: Response,

        search: str = Query(

            default="",

            max_length=MAX_SEARCH_LENGTH,

            description=(
                "Search GitHub usernames."
            ),

        ),

        activity_status: DeveloperActivityFilter = Query(

            default="all",

            description=(
                "Filter developer activity classification."
            ),

        ),

        license_status: DeveloperLicenseFilter = Query(

            default="all",

            description=(
                "Filter current license assignment."
            ),

        ),

        sort_by: DeveloperSortField = Query(

            default="active_days",

            description=(
                "Developer directory sorting field."
            ),

        ),

        sort_direction: DeveloperSortDirection = Query(

            default="desc",

            description=(
                "Developer directory sorting direction."
            ),

        ),

        page: int = Query(

            default=1,

            ge=1,

            le=MAX_PAGE_NUMBER,

            description=(
                "Developer directory page number."
            ),

        ),

        page_size: int = Query(

            default=DEFAULT_PAGE_SIZE,

            ge=1,

            le=MAX_PAGE_SIZE,

            description=(
                "Number of developers per page."
            ),

        ),

        db: Session = Depends(get_db),

    ) -> GitHubCopilotUsersDashboardResponse:

        # ----------------------------------------------------
        # Protect employee-level responses
        # ----------------------------------------------------

        _apply_private_headers(response)

        _validate_dashboard_parameters(
            request
        )

        # ----------------------------------------------------
        # Retrieve synchronized developer analytics
        # ----------------------------------------------------

        try:

            data = get_github_copilot_users_dashboard(

                db,

                search=search,

                activity_status=activity_status,

                license_status=license_status,

                sort_by=sort_by,

                sort_direction=sort_direction,

                page=page,

                page_size=page_size,

            )

        except GitHubUsersDashboardValidationError:

            raise _api_error(

                status.HTTP_422_UNPROCESSABLE_CONTENT,

                "Invalid developer dashboard parameters.",

            ) from None

        except GitHubUsersDashboardError:

            raise _api_error(

                status.HTTP_503_SERVICE_UNAVAILABLE,

                "GitHub developer analytics are unavailable.",

            ) from None

        except SQLAlchemyError:

            raise _api_error(

                status.HTTP_503_SERVICE_UNAVAILABLE,

                "Developer analytics storage is unavailable.",

            ) from None

        # ----------------------------------------------------
        # Validate complete dashboard response
        # ----------------------------------------------------

        return _validate_dashboard_response(
            data
        )

    # ========================================================
    # SECTION 12 - Individual Developer Profile Endpoint
    # ========================================================

    @router.get(

        "/users/{github_user_id}",

        response_model=(
            GitHubCopilotDeveloperProfileResponse
        ),

        status_code=status.HTTP_200_OK,

        summary=(
            "GitHub Copilot individual developer profile"
        ),

        description=(
            "Retrieve an individual GitHub developer's "
            "license assignment, activity classification, "
            "coding productivity, AI credit consumption "
            "and 28-day usage history."
        ),

        responses={

            401: {

                "description":
                    "Authentication required.",

            },

            403: {

                "description":
                    "Administrator authorization required.",

            },

            404: {

                "description":
                    "Developer profile unavailable.",

            },

            422: {

                "description":
                    "Invalid developer identifier.",

            },

            503: {

                "description":
                    "Developer profile service unavailable.",

            },

        },

    )
    def github_copilot_developer_profile(

        request: Request,

        response: Response,

        github_user_id: int = Path(

            ...,

            ge=1,

            le=MAX_GITHUB_USER_ID,

            description=(
                "Stable GitHub developer identifier."
            ),

        ),

        db: Session = Depends(get_db),

    ) -> GitHubCopilotDeveloperProfileResponse:

        # ----------------------------------------------------
        # Protect developer profile responses
        # ----------------------------------------------------

        _apply_private_headers(response)

        _validate_profile_parameters(
            request
        )

        # ----------------------------------------------------
        # Retrieve the selected developer only
        # ----------------------------------------------------

        try:

            data = get_github_copilot_developer_profile(

                db,

                github_user_id=github_user_id,

            )

        except GitHubUsersDashboardValidationError:

            raise _api_error(

                status.HTTP_422_UNPROCESSABLE_CONTENT,

                "Invalid GitHub developer identifier.",

            ) from None

        except GitHubUsersDashboardError:

            raise _api_error(

                status.HTTP_503_SERVICE_UNAVAILABLE,

                "GitHub developer profile is unavailable.",

            ) from None

        except SQLAlchemyError:

            raise _api_error(

                status.HTTP_503_SERVICE_UNAVAILABLE,

                "Developer profile storage is unavailable.",

            ) from None

        # ----------------------------------------------------
        # Developer not found
        # ----------------------------------------------------

        if data is None:

            raise _api_error(

                status.HTTP_404_NOT_FOUND,

                "GitHub developer profile not found.",

            )

        # ----------------------------------------------------
        # Validate individual developer response
        # ----------------------------------------------------

        return _validate_profile_response(
            data
        )

    # ========================================================
    # SECTION 13 - Return Protected Router
    # ========================================================

    return router