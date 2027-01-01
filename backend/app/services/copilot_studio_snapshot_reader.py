from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings

from app.services.copilot_studio_persistence import (
    get_latest_copilot_studio_snapshot,
)


SUPPORTED_ENVIRONMENTS = frozenset({
    "ALL",
    "K-HUB-ENV",
    "PREPROD-COPILOT",
})

SUPPORTED_MODES = frozenset({
    "business",
    "test",
    "all",
})


class CopilotStudioSnapshotReaderError(RuntimeError):
    pass


class CopilotStudioSnapshotAccessError(
    CopilotStudioSnapshotReaderError
):
    pass


def _require_release() -> None:

    if settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is not True:

        raise CopilotStudioSnapshotAccessError(
            "Copilot Studio analytics release is unavailable."
        )


def _validate_request(
    environment_scope: str,
    mode: str,
    period_start: datetime,
    period_end: datetime,
) -> None:

    if environment_scope not in SUPPORTED_ENVIRONMENTS:
        raise ValueError("Unsupported environment scope.")

    if mode not in SUPPORTED_MODES:
        raise ValueError("Unsupported conversation mode.")

    for value in (period_start, period_end):

        if (
            not isinstance(value, datetime)
            or value.utcoffset() is None
        ):
            raise ValueError(
                "Timezone-aware reporting dates are required."
            )

    if period_start >= period_end:
        raise ValueError("Invalid reporting period.")


def _serialize(value: Any) -> Any:

    if isinstance(value, Decimal):
        return str(value)

    if isinstance(value, datetime):
        return value.isoformat()

    return value


def get_copilot_studio_snapshot_overview(
    db: Session,
    *,
    period_start: datetime,
    period_end: datetime,
    environment_scope: str = "ALL",
    mode: str = "business",
    max_age_seconds: int = 900,
) -> dict[str, Any] | None:

    """
    Read aggregate snapshot metrics without external API calls.

    Must only be invoked after backend administrator
    authorization succeeds.

    Does not retrieve identifiable employee records,
    department records or raw transcripts.
    """

    _require_release()

    _validate_request(
        environment_scope,
        mode,
        period_start,
        period_end,
    )

    if (
        type(max_age_seconds) is not int
        or not 1 <= max_age_seconds <= 900
    ):
        raise ValueError("Invalid snapshot freshness limit.")

    snapshot = get_latest_copilot_studio_snapshot(
        db,
        mode=mode,
        environment_scope=environment_scope,
        period_start=period_start,
        period_end=period_end,
    )

    if snapshot is None:
        return None

    if snapshot.status != "completed":
        return None

    if snapshot.official_billing is not False:
        return None

    if (
        snapshot.privacy_min_group_size
        != settings.PRIVACY_MIN_GROUP_SIZE
    ):
        return None

    if (
        snapshot.period_start != period_start
        or snapshot.period_end != period_end
    ):
        return None

    retrieved_at = snapshot.source_retrieved_at

    if retrieved_at is None:
        return None

    if retrieved_at.utcoffset() is None:
        return None

    age_seconds = (
        datetime.now(timezone.utc)
        - retrieved_at
    ).total_seconds()

    if not 0 <= age_seconds <= max_age_seconds:
        return None

    fields = (
        "total_agents",
        "configured_active_agents",
        "agents_with_activity",
        "total_components",
        "total_topics",
        "total_knowledge_sources",
        "total_conversations",
        "total_sessions",
        "user_messages",
        "agent_messages",
        "engaged_sessions",
        "unengaged_sessions",
        "resolved_sessions",
        "abandoned_sessions",
        "escalated_sessions",
        "engagement_rate",
        "resolution_rate",
        "abandonment_rate",
        "average_session_duration_seconds",
        "average_turns_per_session",
        "reported_tokens",
        "estimated_tokens",
        "total_selected_tokens",
        "token_coverage_percentage",
        "modeled_cost_usd",
        "modeled_cost_inr",
    )

    overview = {
        name: _serialize(getattr(snapshot, name))
        for name in fields
    }

    _require_release()

    return {
        "data_available": True,
        "source": "postgresql",
        "sync_run_id": snapshot.id,
        "period_start": snapshot.period_start.isoformat(),
        "period_end": snapshot.period_end.isoformat(),
        "environment_scope": snapshot.environment_scope,
        "mode": snapshot.mode,
        "source_retrieved_at": retrieved_at.isoformat(),
        "snapshot_age_seconds": round(age_seconds, 2),
        "overview": overview,
        "cost_configuration": {
            "cost_per_token_usd": str(
                snapshot.cost_per_token_usd
            ),
            "usd_to_inr_rate": str(
                snapshot.usd_to_inr_rate
            ),
            "exchange_rate_date": (
                snapshot.exchange_rate_date.isoformat()
            ),
            "official_billing": False,
        },
        "employee_details_included": False,
        "department_details_included": False,
        "official_billing": False,
    }