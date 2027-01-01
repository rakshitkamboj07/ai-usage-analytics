from __future__ import annotations

from dataclasses import asdict
from datetime import date, datetime, timezone
from decimal import Decimal
from itertools import islice
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings

from app.services.copilot_studio_agents import (
    get_copilot_studio_agent_inventory,
)

from app.services.copilot_studio_components import (
    get_copilot_studio_component_inventory,
)

from app.services.copilot_studio_conversations import (
    _default_period,
    _validate_period,
    _retrieve_conversation_records,
    build_copilot_studio_conversation_analytics,
)

from app.services.copilot_studio_users import (
    get_copilot_studio_user_analytics,
)

from app.services.copilot_studio_tokens import (
    build_copilot_studio_token_analytics,
)

from app.services.copilot_studio_cost import (
    build_cost_configuration,
    build_copilot_studio_cost_analytics,
)

from app.services.copilot_studio_persistence import (
    get_latest_copilot_studio_snapshot,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

DEFAULT_REPORTING_DAYS = 28

DEFAULT_COST_PER_TOKEN_USD = Decimal("0.01")

MAX_TRANSCRIPT_RECORDS = 50_000

SUPPORTED_ENVIRONMENTS = (
    "K-HUB-ENV",
    "PREPROD-COPILOT",
)

SUPPORTED_MODES = (
    "business",
    "test",
    "all",
)


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioDashboardError(RuntimeError):
    pass


class CopilotStudioDashboardAccessError(
    CopilotStudioDashboardError
):
    pass


# ============================================================
# SECTION 03 - Common Helpers
# ============================================================

def _utc_now() -> datetime:

    return datetime.now(timezone.utc)


def _department_key(value: str) -> str:

    return " ".join(value.split()).casefold()


def _percentage(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator <= 0:
        return None

    return round(
        numerator / denominator * 100,
        2,
    )


def _nullable_sum(
    values: list[Any],
) -> Any:

    available = [
        value
        for value in values
        if value is not None
    ]

    return (
        sum(available)
        if available
        else None
    )


def _serialize_rows(
    rows,
) -> list[dict[str, Any]]:

    return [
        asdict(row)
        for row in rows
    ]


# ============================================================
# SECTION 04 - Release Approval
# ============================================================

def _require_live_release() -> None:

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise CopilotStudioDashboardAccessError(
            "Copilot Studio analytics release is not approved."
        )


# ============================================================
# SECTION 05 - Reporting Period
# ============================================================

def _resolve_period(
    days: int,
    start_date: datetime | None,
    end_date: datetime | None,
) -> tuple[datetime, datetime]:

    if (
        start_date is None
        and end_date is None
    ):

        return _default_period(days)

    if (
        start_date is None
        or end_date is None
    ):

        raise ValueError(
            "Both start_date and end_date are required."
        )

    return _validate_period(
        start_date,
        end_date,
    )


# ============================================================
# SECTION 06 - Request Validation
# ============================================================

def _validate_request(
    environment: str | None,
    mode: str,
    days: int,
) -> str | None:

    if mode not in SUPPORTED_MODES:

        raise ValueError(
            "Unsupported conversation mode."
        )

    if (
        isinstance(days, bool)
        or not isinstance(days, int)
        or not 1 <= days <= 90
    ):

        raise ValueError(
            "Reporting days must be between 1 and 90."
        )

    if environment is None:
        return None

    environment = environment.strip().upper()

    if environment == "ALL":
        return None

    if environment not in SUPPORTED_ENVIRONMENTS:

        raise ValueError(
            "Unsupported Copilot Studio environment."
        )

    return environment


# ============================================================
# SECTION 07 - Employee Cost Analytics
# ============================================================

def _build_employee_rows(
    user_analytics,
    cost_analytics,
) -> list[dict[str, Any]]:

    cost_lookup = {

        row.sender_object_id.casefold():
            row.breakdown

        for row in cost_analytics.sender_costs
    }

    employees = []

    for employee in user_analytics.employees:

        row = asdict(employee)

        cost = cost_lookup.get(
            employee.employee_id.casefold()
        )

        row.update({

            "total_selected_tokens": (
                cost.total.tokens
                if cost is not None
                else None
            ),

            "reported_tokens": (
                cost.reported.tokens
                if cost is not None
                else None
            ),

            "estimated_tokens": (
                cost.estimated.tokens
                if cost is not None
                else None
            ),

            "modeled_cost_usd": (
                cost.total.cost_usd
                if cost is not None
                else None
            ),

            "modeled_cost_inr": (
                cost.total.cost_inr
                if cost is not None
                else None
            ),

            "token_coverage_percentage": (
                cost.coverage_percentage
                if cost is not None
                else None
            ),

            "measured_conversations": (
                cost.reported_conversations
                + cost.estimated_conversations
                if cost is not None
                else 0
            ),

            "official_billing": False,
        })

        employees.append(row)

    return sorted(

        employees,

        key=lambda row: (
            -row["total_conversations"],
            row["employee_name"].casefold(),
        ),
    )


# ============================================================
# SECTION 08 - Department Cost Analytics
# ============================================================

def _build_department_rows(
    user_analytics,
    employees: list[dict[str, Any]], *, admin_department_reporting: bool = False,
) -> list[dict[str, Any]]:

    department_employees: dict[
        str,
        list[dict[str, Any]],
    ] = {}

    for employee in employees:

        key = _department_key(
            employee["department"]
        )

        department_employees.setdefault(
            key,
            [],
        ).append(employee)

    departments = []

    minimum_group_size = (
        (1 if admin_department_reporting is True else settings.PRIVACY_MIN_GROUP_SIZE)
    )

    for department in user_analytics.departments:

        if (
            department.active_employees
            < minimum_group_size
        ):
            continue

        members = department_employees.get(
            _department_key(department.department),
            [],
        )

        if len(members) < minimum_group_size:
            continue

        row = asdict(department)

        measured_conversations = sum(

            member["measured_conversations"]

            for member in members
        )

        row.update({

            "total_selected_tokens": _nullable_sum(
                [
                    member["total_selected_tokens"]
                    for member in members
                ]
            ),

            "reported_tokens": _nullable_sum(
                [
                    member["reported_tokens"]
                    for member in members
                ]
            ),

            "estimated_tokens": _nullable_sum(
                [
                    member["estimated_tokens"]
                    for member in members
                ]
            ),

            "modeled_cost_usd": _nullable_sum(
                [
                    member["modeled_cost_usd"]
                    for member in members
                ]
            ),

            "modeled_cost_inr": _nullable_sum(
                [
                    member["modeled_cost_inr"]
                    for member in members
                ]
            ),

            "token_coverage_percentage": _percentage(
                measured_conversations,
                department.total_conversations,
            ),

            "official_billing": False,
        })

        departments.append(row)

    return sorted(

        departments,

        key=lambda row: (
            -row["total_conversations"],
            row["department"].casefold(),
        ),
    )


# ============================================================
# SECTION 09 - Agent Analytics
# ============================================================

def _build_agent_rows(
    agent_inventory,
    component_inventory,
    conversation_analytics,
    cost_analytics,
) -> list[dict[str, Any]]:

    components = {

        (row.environment, row.agent_id):
            row

        for row in component_inventory.agent_summary
    }

    conversations = {

        (row.environment, row.agent_id):
            row

        for row in conversation_analytics.agent_summary
    }

    costs = {

        (row.environment, row.agent_id):
            row.breakdown

        for row in cost_analytics.agent_costs
    }

    rows = []

    for agent in agent_inventory.agents:

        key = (
            agent.environment,
            agent.agent_id,
        )

        component = components.get(key)

        activity = conversations.get(key)

        cost = costs.get(key)

        row = asdict(agent)

        row.update({

            "total_components": (
                component.total_components
                if component is not None
                else 0
            ),

            "total_topics": (
                component.total_topics
                if component is not None
                else 0
            ),

            "active_topics": (
                component.active_topics
                if component is not None
                else 0
            ),

            "knowledge_sources": (
                component.knowledge_sources
                if component is not None
                else 0
            ),

            "total_conversations": (
                activity.conversations
                if activity is not None
                else 0
            ),

            "total_sessions": (
                activity.sessions
                if activity is not None
                else 0
            ),

            "unique_sender_ids": (
                activity.unique_sender_ids
                if activity is not None
                else 0
            ),

            "engagement_rate": (
                activity.engagement_rate
                if activity is not None
                else None
            ),

            "resolution_rate": (
                activity.resolution_rate
                if activity is not None
                else None
            ),

            "last_activity_at": (
                activity.last_activity_at
                if activity is not None
                else None
            ),

            "total_selected_tokens": (
                cost.total.tokens
                if cost is not None
                else None
            ),

            "modeled_cost_usd": (
                cost.total.cost_usd
                if cost is not None
                else None
            ),

            "modeled_cost_inr": (
                cost.total.cost_inr
                if cost is not None
                else None
            ),

            "official_billing": False,
        })

        rows.append(row)

    return sorted(

        rows,

        key=lambda row: (
            -row["total_conversations"],
            row["name"].casefold(),
        ),
    )


# ============================================================
# SECTION 10 - Live Dashboard Service
# ============================================================

def get_copilot_studio_dashboard(
    *,
    admin_department_reporting: bool = False,
    usd_to_inr_rate: Decimal | str | int,
    exchange_rate_date: date,
    cost_per_token_usd: Decimal | str | int = (
        DEFAULT_COST_PER_TOKEN_USD
    ),
    environment: str | None = None,
    days: int = DEFAULT_REPORTING_DAYS,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    mode: str = "business",
) -> dict[str, Any]:

    _require_live_release()

    environment = _validate_request(
        environment,
        mode,
        days,
    )

    period_start, period_end = _resolve_period(
        days,
        start_date,
        end_date,
    )

    configuration = build_cost_configuration(

        usd_to_inr_rate=usd_to_inr_rate,

        exchange_rate_date=exchange_rate_date,

        cost_per_token_usd=cost_per_token_usd,
    )

    # --------------------------------------------------------
    # Agent inventory
    # --------------------------------------------------------

    agent_inventory = (
        get_copilot_studio_agent_inventory(
            environment=environment,
        )
    )

    # --------------------------------------------------------
    # Components and topics
    # --------------------------------------------------------

    component_inventory = (
        get_copilot_studio_component_inventory(

            environment=environment,

            agent_inventory=agent_inventory,
        )
    )

    # --------------------------------------------------------
    # Retrieve transcripts once for consistent analytics
    # --------------------------------------------------------

    records = tuple(

        islice(

            _retrieve_conversation_records(

                agent_inventory.environments,

                period_start,

                period_end,
            ),

            MAX_TRANSCRIPT_RECORDS + 1,
        )
    )

    if len(records) > MAX_TRANSCRIPT_RECORDS:

        raise CopilotStudioDashboardError(
            "Transcript limit exceeded. Select a shorter period."
        )

    # --------------------------------------------------------
    # Conversation and session analytics
    # --------------------------------------------------------

    conversations = (
        build_copilot_studio_conversation_analytics(

            records,

            agent_inventory=agent_inventory,

            start_date=period_start,

            end_date=period_end,

            mode=mode,
        )
    )

    # --------------------------------------------------------
    # Employee and department analytics
    # --------------------------------------------------------

    users = get_copilot_studio_user_analytics(

        environment=environment,

        days=days,

        start_date=period_start,

        end_date=period_end,

        mode=mode,

        conversation_analytics=conversations,
                admin_department_reporting=admin_department_reporting,
            )

    # --------------------------------------------------------
    # Token analytics
    # --------------------------------------------------------

    tokens = build_copilot_studio_token_analytics(

        records,

        agent_inventory=agent_inventory,

        start_date=period_start,

        end_date=period_end,

        mode=mode,
    )

    # --------------------------------------------------------
    # Cost analytics
    # --------------------------------------------------------

    costs = build_copilot_studio_cost_analytics(

        tokens,

        configuration=configuration,
    )

    if (
        conversations.kpis.total_conversations
        != tokens.kpis.total_conversations
    ):

        raise CopilotStudioDashboardError(
            "Conversation and token coverage reconciliation failed."
        )

    # --------------------------------------------------------
    # Build dashboard tables
    # --------------------------------------------------------

    employees = _build_employee_rows(
        users,
        costs,
    )

    departments = _build_department_rows(
        users,
        employees,
                      admin_department_reporting=admin_department_reporting,
                  )

    agents = _build_agent_rows(

        agent_inventory,

        component_inventory,

        conversations,

        costs,
    )

    released_department_names = {

        _department_key(row["department"])

        for row in departments
    }

    # --------------------------------------------------------
    # Dashboard response
    # --------------------------------------------------------

    return {

        "data_available": True,

        "source": "dataverse_live",

        "generated_at": _utc_now(),

        "period_start": period_start,

        "period_end": period_end,

        "environment_scope": environment or "ALL",

        "environments": list(
            agent_inventory.environments
        ),

        "mode": mode,

        "overview": {

            "total_agents":
                agent_inventory.kpis.total_agents,

            "configured_active_agents":
                agent_inventory.kpis.active_agents,

            "agents_with_activity":
                conversations.kpis.active_agents,

            "total_components":
                component_inventory.kpis.total_components,

            "total_topics":
                component_inventory.kpis.total_topics,

            "total_conversations":
                conversations.kpis.total_conversations,

            "total_sessions":
                conversations.kpis.total_sessions,

            "active_employees":
                users.kpis.active_employees,

            "active_departments":
                users.kpis.active_departments,

            "reportable_departments":
                len(departments),

            "total_messages":
                conversations.kpis.total_messages,

            "engagement_rate":
                conversations.kpis.engagement_rate,

            "resolution_rate":
                conversations.kpis.resolution_rate,

            "total_selected_tokens":
                tokens.kpis.total_selected_tokens,

            "reported_tokens":
                tokens.kpis.reported_tokens,

            "estimated_tokens":
                tokens.kpis.estimated_tokens,

            "token_coverage_percentage":
                tokens.kpis.overall_coverage_percentage,

            "modeled_cost_usd":
                costs.overview.total.cost_usd,

            "modeled_cost_inr":
                costs.overview.total.cost_inr,

            "official_billing": False,
        },

        "agent_inventory": {
            "kpis": asdict(agent_inventory.kpis),
            "state_distribution": _serialize_rows(
                agent_inventory.state_distribution
            ),
            "provisioning_distribution": _serialize_rows(
                agent_inventory.provisioning_distribution
            ),
            "environment_summary": _serialize_rows(
                agent_inventory.environment_summary
            ),
        },

        "components": {
            "kpis": asdict(component_inventory.kpis),
            "distribution": _serialize_rows(
                component_inventory.component_distribution
            ),
            "topics": _serialize_rows(
                component_inventory.topics
            ),
        },

        "conversation_analytics": {
            "kpis": asdict(conversations.kpis),
            "mode_summary": asdict(
                conversations.mode_summary
            ),
            "daily_trend": _serialize_rows(
                conversations.daily_trend
            ),
            "channel_distribution": _serialize_rows(
                conversations.channel_distribution
            ),
            "outcome_distribution": _serialize_rows(
                conversations.outcome_distribution
            ),
            "engagement_distribution": _serialize_rows(
                conversations.engagement_distribution
            ),
            "environment_summary": _serialize_rows(
                conversations.environment_summary
            ),
        },

        "employee_analytics": {
            "kpis": asdict(users.kpis),
            "usage_frequency": _serialize_rows(
                users.usage_frequency
            ),
            "daily_trend": _serialize_rows(
                users.daily_trend
            ),
            "employees": employees,
        },

        "department_analytics": {
            "departments": departments,
            "minimum_group_size":
                (1 if admin_department_reporting is True else settings.PRIVACY_MIN_GROUP_SIZE),
            "suppressed_departments":
                users.kpis.suppressed_departments,
            "daily_trend": _serialize_rows(
                row
                for row in users.department_daily_trend
                if (
                    _department_key(row.department)
                    in released_department_names
                    and row.active_employees
                    >= (1 if admin_department_reporting is True else settings.PRIVACY_MIN_GROUP_SIZE)
                )
            ),
        },

        "token_analytics": {
            "kpis": asdict(tokens.kpis),
            "tokenizer_encoding":
                tokens.tokenizer_encoding,
            "daily_trend": _serialize_rows(
                tokens.daily_trend
            ),
            "agent_usage": _serialize_rows(
                tokens.agent_usage
            ),
            "environment_usage": _serialize_rows(
                tokens.environment_usage
            ),
        },

        "cost_analytics": {
            "configuration": asdict(configuration),
            "overview": asdict(costs.overview),
            "daily_trend": _serialize_rows(
                costs.daily_trend
            ),
            "agent_costs": _serialize_rows(
                costs.agent_costs
            ),
            "environment_costs": _serialize_rows(
                costs.environment_costs
            ),
            "unmapped_agent_cost": asdict(
                costs.unmapped_agent_cost
            ),
            "unattributed_sender_cost": asdict(
                costs.unattributed_sender_cost
            ),
            "official_billing": False,
            "copilot_credits_available": False,
        },

        "agents": agents,

        "data_quality": {
            "agents": asdict(
                agent_inventory.data_quality
            ),
            "components": asdict(
                component_inventory.data_quality
            ),
            "conversations": asdict(
                conversations.data_quality
            ),
            "employees": asdict(
                users.data_quality
            ),
            "tokens": asdict(
                tokens.data_quality
            ),
        },

        "data_policy": {
            "employee_details_included": True,
            "department_details_included": True,
            "identifiable_details_persisted_by_service": False,
            "raw_transcripts_included": False,
            "official_billing_available": False,
        },

        "limitations": [

            "Token estimates may not include system prompts, "
            "hidden reasoning or tool-processing tokens.",

            "Modeled costs use the configured internal token rate "
            "and are not Microsoft billing charges.",

            "Employee analytics include eligible directory "
            "identities that could be matched to conversations.",

            "Department reporting retains the existing "
            "minimum-group-size protection.",

            "Agent inventory reflects the currently "
            "retrievable inventory.",

            "Department costs cover attributable employee "
            "activity and may not reconcile to the overall cost.",
        ],
    }


# ============================================================
# SECTION 11 - Latest Persisted Snapshot Metadata
# ============================================================

def get_copilot_studio_snapshot_status(
    db: Session,
    *,
    environment: str | None = None,
    mode: str = "business",
) -> dict[str, Any]:

    _require_live_release()

    environment = _validate_request(
        environment,
        mode,
        DEFAULT_REPORTING_DAYS,
    )

    snapshot = get_latest_copilot_studio_snapshot(

        db,

        mode=mode,

        environment_scope=environment or "ALL",
    )

    if snapshot is None:

        return {

            "data_available": False,

            "source": "postgresql",

            "last_sync_at": None,
        }

    return {

        "data_available": True,

        "source": "postgresql",

        "sync_run_id": snapshot.id,

        "status": snapshot.status,

        "period_start": snapshot.period_start,

        "period_end": snapshot.period_end,

        "last_sync_at": snapshot.finished_at,

        "environment_scope":
            snapshot.environment_scope,

        "mode": snapshot.mode,

        "official_billing": False,
    }