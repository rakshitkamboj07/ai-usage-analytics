import os

from fastapi import HTTPException, Response
from pydantic import BaseModel

from app.integrations.microsoft_graph_client import (
    GraphConfigurationError,
    GraphResponseError,
    MicrosoftGraphClient,
)

from app.services.copilot_studio import (
    get_studio_overview,
)


class StudioMember(BaseModel):

    name: str | None

    department: str | None


def studio_members(
    response: Response,
) -> list[StudioMember]:

    headers = {
        "Cache-Control": "private, no-store"
    }

    response.headers.update(headers)

    if os.getenv(
        "COPILOT_STUDIO_MEMBERS_ENABLED"
    ) != "true":

        raise HTTPException(
            403,
            "Employee directory disabled.",
            headers=headers,
        )

    try:

        rows: list[tuple[str, str]] = []

        overview = get_studio_overview(
            MicrosoftGraphClient(),
            member_rows=rows,
        )

        if len(rows) != overview.licensed_members:

            raise ValueError(
                "Member count mismatch."
            )

        labels: dict[str, str] = {}

        result = []

        for name, dept in rows:

            label = (
                labels.setdefault(
                    dept.casefold(),
                    dept,
                )
                if dept else None
            )

            result.append(
                StudioMember(
                    name=name or None,
                    department=label,
                )
            )

        return sorted(
            result,
            key=lambda m: (
                m.name is None,
                (m.name or "").casefold(),
            ),
        )

    except PermissionError:

        raise HTTPException(
            403,
            "Studio access disabled.",
            headers=headers,
        ) from None

    except GraphConfigurationError:

        raise HTTPException(
            503,
            "Graph unavailable.",
            headers=headers,
        ) from None

    except (
        GraphResponseError,
        ValueError,
        KeyError,
        TypeError,
        AttributeError,
        OSError,
    ):

        raise HTTPException(
            502,
            "Inventory unavailable.",
            headers=headers,
        ) from None
