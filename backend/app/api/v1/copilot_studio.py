"""
AI Usage Pulse - Copilot Studio API

Protected Microsoft Graph license analytics.
"""
    
from collections.abc import Callable
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
)

from app.core.config import settings

from app.integrations.microsoft_graph_client import (
    GraphConfigurationError,
    GraphResponseError,
    MicrosoftGraphClient,
)

from app.schemas.copilot_studio import (
    StudioOverviewResponse,
)

from app.services.copilot_studio import (
    get_studio_overview,
)


# ============================================================
# SECTION 01 - Protected Router Factory
# ============================================================

def build_copilot_studio_router(
    require_access: Callable[..., Any],
) -> APIRouter:

    router = APIRouter(

        prefix="/copilot-studio",

        tags=["Copilot Studio"],

        dependencies=[
            Depends(require_access),
        ],
    )

    # ========================================================
    # SECTION 02 - Copilot Studio Dashboard Overview
    # ========================================================

    @router.get(
        "/overview",
        response_model=StudioOverviewResponse,
    )
    def overview(
        response: Response,
    ) -> StudioOverviewResponse:

        no_store = {
            "Cache-Control": "no-store"
        }

        response.headers.update(
            no_store
        )

        try:

            # Retrieve live Microsoft Graph data.

            result = get_studio_overview(
                MicrosoftGraphClient()
            )

            # Validate the complete API response.

            data = StudioOverviewResponse.model_validate(
                result
            )

            # Enforce the configured privacy threshold.

            if (
                data.minimum_group_size
                < settings.PRIVACY_MIN_GROUP_SIZE
            ):

                raise PermissionError

            return data

        # ----------------------------------------------------
        # SECTION 03 - Privacy and Authorization Errors
        # ----------------------------------------------------

        except PermissionError:

            raise HTTPException(

                status_code=403,

                detail="Studio reporting is disabled.",

                headers=no_store,

            ) from None

        # ----------------------------------------------------
        # SECTION 04 - Graph Configuration Errors
        # ----------------------------------------------------

        except GraphConfigurationError:

            raise HTTPException(

                status_code=503,

                detail="Studio reporting is unavailable.",

                headers=no_store,

            ) from None

        # ----------------------------------------------------
        # SECTION 05 - Graph and Data Validation Errors
        # ----------------------------------------------------

        except (
            GraphResponseError,
            ValueError,
            KeyError,
            TypeError,
            AttributeError,
            OSError,
        ):

            raise HTTPException(

                status_code=502,

                detail=(
                    "Studio inventory could not be verified."
                ),

                headers=no_store,

            ) from None

    return router