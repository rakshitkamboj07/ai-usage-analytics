
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import CopilotUsageAggregate
from app.schemas.usage import UsageFilters, UsageSummary


_PERIOD_CODE = "D90"

_SOURCE_LIMITATIONS = [
    "Usage is based on Microsoft Graph Copilot D90 reports.",
    "D90 reports represent rolling period aggregates.",
    "Daily usage history is not currently available.",
    "Request count represents Copilot prompts.",
    "Token consumption is not available from the current source.",
    "Cost analytics requires verified license pricing.",
    "Unavailable or privacy-suppressed metrics are returned as null.",
    "Teams Premium-specific activity is not currently available.",
]


def get_usage_summary(
    db: Session,
    filters: UsageFilters,
) -> UsageSummary:

    scope = (
        "department"
        if filters.department_id is not None
        else "organization"
    )

    response = UsageSummary(
        period_code=_PERIOD_CODE,
        department_id=filters.department_id,
        scope=scope,
        source_limitations=list(_SOURCE_LIMITATIONS),
    )

    today = datetime.now(timezone.utc).date()

    organization = db.scalar(
        select(CopilotUsageAggregate)
        .where(
            CopilotUsageAggregate.scope == "organization",
            CopilotUsageAggregate.period_code == _PERIOD_CODE,
            CopilotUsageAggregate.report_refresh_date <= today,
        )
        .order_by(
            CopilotUsageAggregate.report_refresh_date.desc()
        )
        .limit(1)
    )

    if organization is None:
        return response

    if (
        organization.reported_users
        < settings.PRIVACY_MIN_GROUP_SIZE
    ):
        return response

    aggregate = organization

    if filters.department_id is not None:

        aggregate = db.scalar(
            select(CopilotUsageAggregate)
            .where(
                CopilotUsageAggregate.scope == "department",
                CopilotUsageAggregate.scope_key
                == str(filters.department_id),
                CopilotUsageAggregate.period_code
                == _PERIOD_CODE,
                CopilotUsageAggregate.report_refresh_date
                == organization.report_refresh_date,
                CopilotUsageAggregate.reported_users
                >= settings.PRIVACY_MIN_GROUP_SIZE,
            )
        )

        if aggregate is None:
            return response

    return UsageSummary(
        period_code=_PERIOD_CODE,
        report_refresh_date=aggregate.report_refresh_date,
        department_id=filters.department_id,
        scope=scope,
        reported_users=aggregate.reported_users,
        active_users=aggregate.active_users,
        request_count=aggregate.prompts_all_apps,
        prompts_chat_work=aggregate.prompts_chat_work,
        prompts_chat_web=aggregate.prompts_chat_web,
        total_active_days=aggregate.total_active_days,
        input_tokens=None,
        output_tokens=None,
        cost=None,
        app_active_users=aggregate.app_active_users,
        data_available=True,
        source_limitations=list(_SOURCE_LIMITATIONS),
    )
