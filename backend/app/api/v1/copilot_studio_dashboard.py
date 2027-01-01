from __future__ import annotations

import os

from datetime import date
from decimal import Decimal
from typing import Any, Callable

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
)

from sqlalchemy.orm import Session

from app.db.session import get_db

from app.schemas.copilot_studio_dashboard import (
    ConversationMode,
    EnvironmentScope,
    CopilotStudioDashboardResponse,
    CopilotStudioSnapshotStatusResponse,
)

from app.services.copilot_studio_dashboard import (
    CopilotStudioDashboardAccessError,
    get_copilot_studio_dashboard,
    get_copilot_studio_snapshot_status,
)


from collections.abc import Mapping
from uuid import UUID

from fastapi import Request

from app.core.config import settings

from app.services.copilot_studio_dashboard_cache import (
    derive_copilot_studio_cache_scope,
    get_cached_copilot_studio_dashboard,
)


# ============================================================
# SECTION 01 - Cost Configuration
# ============================================================

DEFAULT_COST_PER_TOKEN_USD = Decimal("0.01")

DEFAULT_USD_TO_INR_RATE = Decimal("93.56")

DEFAULT_EXCHANGE_RATE_DATE = date(2027, 1, 1)


# ============================================================
# SECTION 02 - Response Cache Protection
# ============================================================

PRIVATE_HEADERS = {

    "Cache-Control": (
        "private, no-store, no-cache, "
        "max-age=0, must-revalidate"
    ),

    "Pragma": "no-cache",

    "Expires": "0",
}


def _protect_response(
    response: Response,
) -> None:

    for name, value in PRIVATE_HEADERS.items():

        response.headers[name] = value


# ============================================================
# SECTION 03 - Server-Side Cost Configuration
# ============================================================

def _get_cost_configuration():

    configured_rate = os.getenv(
        "COPILOT_STUDIO_USD_TO_INR_RATE"
    )

    configured_date = os.getenv(
        "COPILOT_STUDIO_EXCHANGE_RATE_DATE"
    )

    if (
        configured_rate is None
        and configured_date is None
    ):

        return (
            DEFAULT_USD_TO_INR_RATE,
            DEFAULT_EXCHANGE_RATE_DATE,
        )

    if not configured_rate or not configured_date:

        raise ValueError(
            "Incomplete Studio exchange rate configuration."
        )

    rate = Decimal(configured_rate)

    rate_date = date.fromisoformat(
        configured_date
    )

    if not rate.is_finite() or rate <= 0:

        raise ValueError(
            "Invalid exchange rate configuration."
        )

    if rate_date > date.today():

        raise ValueError(
            "Invalid exchange rate date."
        )

    return rate, rate_date


# ============================================================
# SECTION 04 - Administrator Router
# ============================================================



# COPILOT_STUDIO_DASHBOARD_CACHE_INTEGRATION

def _resolve_dashboard_cache_scope(
    request: Request,
    administrator: Any,
    require_access: Callable[..., Any],
) -> str | None:

    """
    Resolve a process-local cache scope only after the
    existing administrator dependency has succeeded.

    Never trust a frontend-provided cache scope or
    unverified Azure identity headers.
    """

    dependency_name = getattr(
        require_access,
        "__name__",
        "",
    )

    # Local administrator session authentication.
    #
    # The bearer credential has already been checked
    # by the existing local preview administrator guard.

    if (
        settings.ENVIRONMENT == "development"
        and dependency_name
        == "require_admin_overview_preview_access"
    ):

        authorization = request.headers.get(
            "Authorization",
            "",
        )

        scheme, _, token = authorization.partition(" ")

        token = token.strip()

        if (
            scheme.lower() != "bearer"
            or not token
            or len(token) > 4000
            or any(
                character.isspace()
                for character in token
            )
        ):

            return None

        return derive_copilot_studio_cache_scope(
            "local-admin-session:" + token
        )

    # Production Azure SSO authentication.
    #
    # Only use the identity returned by the verified
    # administrator authorization dependency.

    if dependency_name != "require_analytics_admin":

        return None

    if administrator is None:

        return None

    if isinstance(administrator, Mapping):

        tenant_id = (
            administrator.get("tid")
            or administrator.get("tenant_id")
        )

        object_id = (
            administrator.get("oid")
            or administrator.get("object_id")
        )

    else:

        tenant_id = (
            getattr(administrator, "tid", None)
            or getattr(
                administrator,
                "tenant_id",
                None,
            )
        )

        object_id = (
            getattr(administrator, "oid", None)
            or getattr(
                administrator,
                "object_id",
                None,
            )
        )

    try:

        tenant = UUID(str(tenant_id))

        user = UUID(str(object_id))

    except (
        ValueError,
        TypeError,
        AttributeError,
    ):

        return None

    if not tenant.int or not user.int:

        return None

    return derive_copilot_studio_cache_scope(
        f"azure-admin:{tenant}:{user}"
    )


def _get_dashboard_with_cache(
    *,
    request: Request,
    response: Response,
    administrator: Any,
    require_access: Callable[..., Any],
    force_refresh: bool,
    **dashboard_options: Any,
) -> Any:

    """
    Retrieve cached or fresh dashboard analytics without
    weakening administrator or privacy authorization.
    """

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise CopilotStudioDashboardAccessError(
            "Copilot Studio analytics release is unavailable."
        )

    cache_scope = _resolve_dashboard_cache_scope(
        request=request,
        administrator=administrator,
        require_access=require_access,
    )

    # Fail safely to the original dashboard service
    # when a verified cache identity is unavailable.
    #
    # Never share one unrestricted cache across admins.

    if cache_scope is None:

        result = get_copilot_studio_dashboard(
            **dashboard_options
        )

        response.headers[
            "X-Copilot-Studio-Cache"
        ] = "BYPASS"

        return result

    cached_result = (
        get_cached_copilot_studio_dashboard(
            cache_scope=cache_scope,
            force_refresh=force_refresh,
            **dashboard_options,
        )
    )

    response.headers[
        "X-Copilot-Studio-Cache"
    ] = cached_result.status.upper()

    return cached_result.data


def build_copilot_studio_dashboard_router(
    require_access: Callable[..., Any],
) -> APIRouter:

    router = APIRouter(

        prefix="/copilot-studio",

        tags=["Copilot Studio Analytics"],

        dependencies=[
            Depends(require_access),
        ],
    )

    # ========================================================
    # Complete Copilot Studio Dashboard
    # ========================================================

    @router.get(

        "/analytics",

        response_model=(
            CopilotStudioDashboardResponse
        ),

        summary="Get administrator Copilot Studio analytics",

        responses={

            401: {
                "description": "Authentication required"
            },

            403: {
                "description": "Administrator access required"
            },

            503: {
                "description": "Analytics unavailable"
            },
        },
    )
    def get_dashboard(
        request: Request,
        response: Response,
        days: int = Query(default=28, ge=1, le=90),
        environment: EnvironmentScope = Query(default='ALL'),
        mode: ConversationMode = Query(default='business'),
        administrator: Any = Depends(require_access),
        refresh: bool = Query(default=False),
    ) -> CopilotStudioDashboardResponse:

        _protect_response(response)

        try:

            exchange_rate, exchange_rate_date = (
                _get_cost_configuration()
            )

            result = _get_dashboard_with_cache(
                request=request,
                response=response,
                administrator=administrator,
                require_access=require_access,
                force_refresh=refresh,
                usd_to_inr_rate=exchange_rate,
                exchange_rate_date=exchange_rate_date,
                cost_per_token_usd=DEFAULT_COST_PER_TOKEN_USD,
                environment=environment,
                days=days,
                mode=mode,
                         admin_department_reporting=(getattr(require_access, '__name__', '') == 'require_analytics_admin' or (settings.ENVIRONMENT == 'development' and getattr(require_access, '__name__', '') == 'require_admin_overview_preview_access')),
                     )

            return (
                CopilotStudioDashboardResponse
                .model_validate(result)
            )

        except CopilotStudioDashboardAccessError:

            raise HTTPException(

                status_code=403,

                detail=(
                    "Copilot Studio analytics "
                    "release is unavailable."
                ),

                headers=PRIVATE_HEADERS,

            ) from None

        except Exception:

            raise HTTPException(

                status_code=503,

                detail=(
                    "Copilot Studio analytics "
                    "are temporarily unavailable."
                ),

                headers=PRIVATE_HEADERS,

            ) from None

    # ========================================================
    # Latest Database Snapshot Status
    # ========================================================

    @router.get(

        "/analytics/snapshot-status",

        response_model=(
            CopilotStudioSnapshotStatusResponse
        ),

        summary="Get latest Copilot Studio snapshot status",

        responses={

            401: {
                "description": "Authentication required"
            },

            403: {
                "description": "Administrator access required"
            },

            503: {
                "description": "Snapshot status unavailable"
            },
        },
    )
    def get_snapshot_status(

        response: Response,

        environment: EnvironmentScope = Query(
            default="ALL",
        ),

        mode: ConversationMode = Query(
            default="business",
        ),

        db: Session = Depends(get_db),

    ) -> CopilotStudioSnapshotStatusResponse:

        _protect_response(response)

        try:

            result = get_copilot_studio_snapshot_status(

                db,

                environment=environment,

                mode=mode,
            )

            return (
                CopilotStudioSnapshotStatusResponse
                .model_validate(result)
            )

        except CopilotStudioDashboardAccessError:

            raise HTTPException(

                status_code=403,

                detail=(
                    "Copilot Studio analytics "
                    "release is unavailable."
                ),

                headers=PRIVATE_HEADERS,

            ) from None

        except Exception:

            raise HTTPException(

                status_code=503,

                detail=(
                    "Copilot Studio snapshot "
                    "status is unavailable."
                ),

                headers=PRIVATE_HEADERS,

            ) from None


    # ========================================================
    # PostgreSQL Snapshot Overview
    # ========================================================

    @router.get(
        "/analytics/snapshot-overview",
        summary="Get stored Copilot Studio overview",
        responses={
            401: {
                "description": "Authentication required"
            },
            403: {
                "description": "Administrator access required"
            },
            503: {
                "description": "Snapshot unavailable"
            },
        },
    )
    def get_snapshot_overview(
        response: Response,
        days: int = Query(default=28, ge=1, le=90),
        environment: EnvironmentScope = Query(default="ALL"),
        mode: ConversationMode = Query(default="business"),
        db: Session = Depends(get_db),
    ) -> dict[str, Any]:

        from app.services.copilot_studio_snapshot_reader import (
            CopilotStudioSnapshotAccessError,
            get_copilot_studio_snapshot_overview,
        )

        from app.services.copilot_studio_sync import (
            _resolve_period,
        )

        _protect_response(response)

        try:

            if (
                settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
                is not True
            ):
                raise CopilotStudioSnapshotAccessError(
                    "Analytics release is unavailable."
                )

            rate, rate_date = _get_cost_configuration()

            start, end = _resolve_period(
                days,
                None,
                None,
            )

            result = get_copilot_studio_snapshot_overview(
                db,
                period_start=start,
                period_end=end,
                environment_scope=environment,
                mode=mode,
                max_age_seconds=900,
            )

            # Reject snapshots generated using a different
            # exchange rate or internal token cost.

            if result is not None:

                configuration = result["cost_configuration"]

                if (
                    Decimal(configuration["usd_to_inr_rate"])
                    != rate

                    or date.fromisoformat(
                        configuration["exchange_rate_date"]
                    ) != rate_date

                    or Decimal(
                        configuration["cost_per_token_usd"]
                    ) != DEFAULT_COST_PER_TOKEN_USD
                ):
                    result = None

            if result is None:

                response.headers[
                    "X-Copilot-Studio-Source"
                ] = "SNAPSHOT-MISS"

                return {
                    "data_available": False,
                    "source": "postgresql",
                    "environment_scope": environment,
                    "mode": mode,
                    "period_start": start.isoformat(),
                    "period_end": end.isoformat(),
                    "overview": None,
                    "live_retrieval_required": True,
                    "official_billing": False,
                    "employee_details_included": False,
                    "department_details_included": False,
                }

            response.headers[
                "X-Copilot-Studio-Source"
            ] = "SNAPSHOT-HIT"

            return {
                **result,
                "live_retrieval_required": False,
            }

        except CopilotStudioSnapshotAccessError:

            raise HTTPException(
                status_code=403,
                detail="Copilot Studio analytics release is unavailable.",
                headers=PRIVATE_HEADERS,
            ) from None

        except Exception:

            raise HTTPException(
                status_code=503,
                detail="Copilot Studio snapshot overview is unavailable.",
                headers=PRIVATE_HEADERS,
            ) from None


    return router
