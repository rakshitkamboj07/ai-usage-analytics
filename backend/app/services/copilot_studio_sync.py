"""
AI Usage Pulse
Copilot Studio Synchronization Service.

Coordinates:
    - Agent inventory
    - Component inventory
    - Conversation analytics
    - Microsoft Graph identity matching
    - Token analytics
    - Internal modeled USD and INR costs
    - PostgreSQL snapshot persistence

Raw transcripts are processed in memory only.

Identifiable employee and department rows are not persisted
until storage approval and retention enforcement are implemented.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, fields
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Iterable
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import settings

from app.models.copilot_studio_analytics import (
    CopilotStudioSyncRun,
    CopilotStudioAgentUsage,
    CopilotStudioDailyUsage,
    CopilotStudioEnvironmentUsage,
)

from app.services.copilot_studio_agents import (
    get_copilot_studio_agent_inventory,
)

from app.services.copilot_studio_components import (
    get_copilot_studio_component_inventory,
)

from app.services.copilot_studio_conversations import (
    build_copilot_studio_conversation_analytics,
    _retrieve_conversation_records,
    _resolve_environments,
    _default_period,
    _validate_period,
    _build_kpis,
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
    CopilotStudioPersistencePolicy,
    CopilotStudioSnapshotPayload,
    CopilotStudioPersistenceResult,
    CopilotStudioPrivacyError,
    CopilotStudioSnapshotValidationError,
    create_copilot_studio_sync_run,
    persist_copilot_studio_snapshot,
    mark_copilot_studio_sync_failed,
)


# ============================================================
# SECTION 01 - Constants
# ============================================================

DEFAULT_REPORTING_DAYS = 28

DEFAULT_COST_PER_TOKEN_USD = Decimal("0.01")

SUPPORTED_MODES = (
    "business",
    "test",
    "all",
)

SUPPORTED_ENVIRONMENTS = (
    "K-HUB-ENV",
    "PREPROD-COPILOT",
)

CONVERSATION_FIELDS = (
    "total_conversations",
    "total_sessions",
    "user_messages",
    "agent_messages",
    "unknown_sender_messages",
    "engaged_sessions",
    "unengaged_sessions",
    "unknown_engagement_sessions",
    "resolved_sessions",
    "abandoned_sessions",
    "escalated_sessions",
    "unresolved_sessions",
    "no_outcome_sessions",
    "other_outcome_sessions",
    "engagement_rate",
    "resolution_rate",
    "abandonment_rate",
    "escalation_rate",
    "average_session_duration_seconds",
    "average_turns_per_session",
    "topic_recognitions",
    "topic_redirects",
    "error_events",
)

COMPONENT_FIELDS = (
    "total_components",
    "total_topics",
    "active_topics",
    "inactive_topics",
    "knowledge_sources",
    "skills",
    "triggers",
    "variables",
    "entities",
)


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioSyncError(RuntimeError):
    """Base synchronization error."""


class CopilotStudioSyncValidationError(
    CopilotStudioSyncError
):
    """Invalid synchronization input or source data."""


class CopilotStudioSyncExecutionError(
    CopilotStudioSyncError
):
    """Synchronization could not be completed."""


# ============================================================
# SECTION 03 - Synchronization Result
# ============================================================

@dataclass(frozen=True)
class CopilotStudioSyncResult:

    sync_run_id: int

    run_uuid: UUID

    status: str

    mode: str

    environment_scope: str

    period_start: datetime

    period_end: datetime

    total_agents: int

    total_components: int

    total_topics: int

    total_conversations: int

    total_sessions: int

    active_employees: int

    reported_tokens: int | None

    estimated_tokens: int | None

    total_selected_tokens: int | None

    modeled_cost_usd: Decimal | None

    modeled_cost_inr: Decimal | None

    employees_saved: int

    departments_saved: int

    daily_records_saved: int

    environments_saved: int

    completed_at: datetime

    official_billing: bool = False


# ============================================================
# SECTION 04 - General Helpers
# ============================================================

def _utc_now() -> datetime:

    return datetime.now(timezone.utc)


def _decimal_value(value):

    if value is None:

        return None

    return Decimal(str(value))


def _copy_fields(
    source: Any,
    names: Iterable[str],
) -> dict[str, Any]:

    result = {}

    for name in names:

        value = getattr(source, name)

        if isinstance(value, float):

            value = Decimal(str(value))

        result[name] = value

    return result


def _filter_model_fields(
    model,
    values: dict[str, Any],
) -> dict[str, Any]:

    allowed = {
        column.name
        for column in model.__table__.columns
    }

    return {
        name: value
        for name, value in values.items()
        if name in allowed
    }


def _optional_sum(
    values: Iterable[int | None],
) -> int | None:

    available = [
        value
        for value in values
        if value is not None
    ]

    if not available:

        return None

    return sum(available)


def _conversation_key(conversation):

    return (
        conversation.environment,
        tuple(sorted(conversation.transcript_ids)),
    )


def _identity(value):

    if value is None:

        return None

    return str(UUID(str(value)))


# ============================================================
# SECTION 05 - Reporting Period
# ============================================================

def _resolve_period(
    days: int,
    start_date: datetime | None,
    end_date: datetime | None,
):

    if (
        isinstance(days, bool)
        or not isinstance(days, int)
        or days < 1
        or days > 365
    ):

        raise CopilotStudioSyncValidationError(
            "Reporting days must be between 1 and 365."
        )

    if start_date is None and end_date is None:

        start, end = _default_period(days)

    elif start_date is None or end_date is None:

        raise CopilotStudioSyncValidationError(
            "Both reporting dates must be supplied."
        )

    else:

        start, end = _validate_period(
            start_date,
            end_date,
        )

    if end > _utc_now():

        raise CopilotStudioSyncValidationError(
            "Reporting period cannot end in the future."
        )

    return start, end


# ============================================================
# SECTION 06 - Conversation and Token Matching
# ============================================================

def _match_conversation_tokens(
    conversation_analytics,
    token_analytics,
):

    conversations = {}

    tokens = {}

    for conversation in conversation_analytics.conversations:

        key = _conversation_key(conversation)

        if key in conversations:

            raise CopilotStudioSyncValidationError(
                "Duplicate conversation identity."
            )

        conversations[key] = conversation

    for token in token_analytics.conversations:

        key = _conversation_key(token)

        if key in tokens:

            raise CopilotStudioSyncValidationError(
                "Duplicate token conversation identity."
            )

        tokens[key] = token

    if set(conversations) != set(tokens):

        raise CopilotStudioSyncValidationError(
            "Conversation and token snapshots do not match."
        )

    for key, conversation in conversations.items():

        token = tokens[key]

        if (
            conversation.mode != token.mode
            or conversation.agent_id != token.agent_id
            or conversation.started_at != token.started_at
            or conversation.sender_object_id
            != token.sender_object_id
        ):

            raise CopilotStudioSyncValidationError(
                "Conversation token metadata mismatch."
            )

    return tokens


# ============================================================
# SECTION 07 - Token Metrics
# ============================================================

def _build_token_metrics(
    conversations,
    token_lookup,
):

    rows = [
        token_lookup[_conversation_key(item)]
        for item in conversations
    ]

    reported = [
        item
        for item in rows
        if item.source == "reported"
    ]

    estimated = [
        item
        for item in rows
        if item.source == "estimated"
    ]

    unavailable = [
        item
        for item in rows
        if item.source == "unavailable"
    ]

    if (
        len(reported)
        + len(estimated)
        + len(unavailable)
        != len(rows)
    ):

        raise CopilotStudioSyncValidationError(
            "Unsupported token source."
        )

    for item in rows:

        if item.source == "reported":

            if (
                item.reported_total_tokens is None
                or item.selected_total_tokens
                != item.reported_total_tokens
            ):

                raise CopilotStudioSyncValidationError(
                    "Invalid reported token measurement."
                )

        elif item.source == "estimated":

            if (
                item.estimated_total_tokens is None
                or item.selected_total_tokens
                != item.estimated_total_tokens
            ):

                raise CopilotStudioSyncValidationError(
                    "Invalid estimated token measurement."
                )

        elif item.selected_total_tokens is not None:

            raise CopilotStudioSyncValidationError(
                "Unavailable token record contains selected tokens."
            )

    return {
        "reported_conversations": len(reported),

        "estimated_conversations": len(estimated),

        "unavailable_conversations": len(unavailable),

        "ambiguous_conversations": sum(
            bool(item.ambiguous_measurements)
            for item in rows
        ),

        "reported_tokens": _optional_sum(
            item.reported_total_tokens
            for item in reported
        ),

        "estimated_tokens": _optional_sum(
            item.estimated_total_tokens
            for item in estimated
        ),

        "total_selected_tokens": _optional_sum(
            item.selected_total_tokens
            for item in rows
        ),

        "reported_input_tokens": _optional_sum(
            item.reported_input_tokens
            for item in reported
        ),

        "reported_output_tokens": _optional_sum(
            item.reported_output_tokens
            for item in reported
        ),

        "estimated_input_tokens": _optional_sum(
            item.estimated_input_tokens
            for item in estimated
        ),

        "estimated_output_tokens": _optional_sum(
            item.estimated_output_tokens
            for item in estimated
        ),

        "cached_tokens": _optional_sum(
            item.cached_tokens
            for item in reported
        ),

        "reasoning_tokens": _optional_sum(
            item.reasoning_tokens
            for item in reported
        ),
    }


# ============================================================
# SECTION 08 - Combined Analytics Metrics
# ============================================================

def _build_metrics(
    conversations,
    token_lookup,
):

    conversations = tuple(conversations)

    kpis = _build_kpis(conversations)

    values = _copy_fields(
        kpis,
        CONVERSATION_FIELDS,
    )

    values.update(
        _build_token_metrics(
            conversations,
            token_lookup,
        )
    )

    return values


# ============================================================
# SECTION 09 - Agent Snapshot Mapping
# ============================================================

def _build_agent_rows(
    agent_inventory,
    component_inventory,
    conversations,
    token_lookup,
):

    component_lookup = {
        (item.environment, item.agent_id): item
        for item in component_inventory.agent_summary
    }

    conversation_groups = defaultdict(list)

    for item in conversations:

        if item.agent_id is not None:

            conversation_groups[
                (item.environment, item.agent_id)
            ].append(item)

    rows = []

    for agent in agent_inventory.agents:

        key = (
            agent.environment,
            agent.agent_id,
        )

        selected = tuple(
            conversation_groups.get(key, ())
        )

        component = component_lookup.get(key)

        values = {
            "environment": agent.environment,

            "agent_id": _identity(agent.agent_id),

            "agent_name": agent.name,

            "schema_name": agent.schema_name,

            "state_code": agent.state_code,

            "status_code": agent.status_code,

            "provisioning_status": agent.provisioning_status,

            "language_code": agent.language_code,

            "authentication_mode": agent.authentication_mode,

            "is_managed": agent.is_managed,

            "agent_created_at": agent.created_at,

            "agent_modified_at": agent.modified_at,

            "published_at": agent.published_at,

            "last_activity_at": max(
                (
                    item.last_activity_at
                    for item in selected
                    if item.last_activity_at is not None
                ),
                default=None,
            ),

            "unique_sender_ids": _build_kpis(
                selected
            ).unique_sender_ids,
        }

        if component is not None:

            values.update(
                _copy_fields(
                    component,
                    COMPONENT_FIELDS,
                )
            )

        else:

            values.update(
                {
                    name: 0
                    for name in COMPONENT_FIELDS
                }
            )

        values.update(
            _build_metrics(
                selected,
                token_lookup,
            )
        )

        rows.append(
            _filter_model_fields(
                CopilotStudioAgentUsage,
                values,
            )
        )

    return tuple(rows)


# ============================================================
# SECTION 10 - Daily Snapshot Mapping
# ============================================================

def _build_daily_rows(
    conversation_analytics,
    user_analytics,
    token_lookup,
):

    groups = defaultdict(list)

    for item in conversation_analytics.conversations:

        activity_date = item.started_at.astimezone(
            timezone.utc
        ).date()

        groups[activity_date].append(item)

    employee_lookup = {
        item.activity_date: item.active_employees
        for item in user_analytics.daily_trend
    }

    first_date = (
        conversation_analytics.period_start
        .astimezone(timezone.utc)
        .date()
    )

    last_date = (
        (
            conversation_analytics.period_end
            - timedelta(microseconds=1)
        )
        .astimezone(timezone.utc)
        .date()
    )

    rows = []

    activity_date = first_date

    while activity_date <= last_date:

        selected = tuple(
            groups.get(activity_date, ())
        )

        kpis = _build_kpis(selected)

        values = {
            "activity_date": activity_date,

            "active_agents": kpis.active_agents,

            "active_employees": employee_lookup.get(
                activity_date,
                0,
            ),

            "unique_sender_ids": kpis.unique_sender_ids,
        }

        values.update(
            _build_metrics(
                selected,
                token_lookup,
            )
        )

        rows.append(
            _filter_model_fields(
                CopilotStudioDailyUsage,
                values,
            )
        )

        activity_date += timedelta(days=1)

    return tuple(rows)


# ============================================================
# SECTION 11 - Environment Snapshot Mapping
# ============================================================

def _build_environment_rows(
    agent_inventory,
    component_inventory,
    conversation_analytics,
    user_analytics,
    token_lookup,
):

    agent_lookup = {
        item.environment: item
        for item in agent_inventory.environment_summary
    }

    component_lookup = {
        item.environment: item
        for item in component_inventory.environment_summary
    }

    employee_lookup = {
        item.environment: item
        for item in user_analytics.environment_summary
    }

    rows = []

    for environment in conversation_analytics.environments:

        selected = tuple(
            item
            for item in conversation_analytics.conversations
            if item.environment == environment
        )

        agent = agent_lookup.get(environment)

        component = component_lookup.get(environment)

        employee = employee_lookup.get(environment)

        if agent is None or component is None:

            raise CopilotStudioSyncValidationError(
                "Environment inventory summary missing."
            )

        kpis = _build_kpis(selected)

        total = (
            conversation_analytics.kpis.total_conversations
        )

        values = {
            "environment": environment,

            "total_agents": agent.total_agents,

            "configured_active_agents": agent.active_agents,

            "agents_with_activity": kpis.active_agents,

            "active_employees": (
                employee.active_employees
                if employee is not None
                else 0
            ),

            "unique_sender_ids": kpis.unique_sender_ids,

            "total_components": component.total_components,

            "total_topics": component.total_topics,

            "active_topics": component.active_topics,

            "inactive_topics": component.inactive_topics,

            "knowledge_sources": component.knowledge_sources,

            "conversation_share_percentage": (
                Decimal(len(selected))
                * Decimal("100")
                / Decimal(total)
                if total
                else None
            ),
        }

        values.update(
            _build_metrics(
                selected,
                token_lookup,
            )
        )

        rows.append(
            _filter_model_fields(
                CopilotStudioEnvironmentUsage,
                values,
            )
        )

    return tuple(rows)


# ============================================================
# SECTION 12 - Overview Snapshot Mapping
# ============================================================

def _build_overview(
    agent_inventory,
    component_inventory,
    conversation_analytics,
    user_analytics,
    token_analytics,
    cost_analytics,
    token_lookup,
):

    agent = agent_inventory.kpis

    component = component_inventory.kpis

    conversation = conversation_analytics.kpis

    users = user_analytics.kpis

    mode_summary = conversation_analytics.mode_summary

    values = {
        "source_retrieved_at": _utc_now(),

        "total_agents": agent.total_agents,

        "configured_active_agents": agent.active_agents,

        "agents_with_activity": conversation.active_agents,

        "total_components": component.total_components,

        "total_topics": component.total_topics,

        "total_knowledge_sources": component.knowledge_sources,

        "active_employees": users.active_employees,

        "active_departments": users.active_departments,

        "suppressed_departments": users.suppressed_departments,

        "unique_sender_ids": conversation.unique_sender_ids,

        "business_conversations": (
            mode_summary.business_conversations
        ),

        "test_conversations": (
            mode_summary.test_conversations
        ),

        "unknown_mode_conversations": (
            mode_summary.unknown_conversations
        ),

        "conflicting_mode_conversations": (
            mode_summary.conflicting_conversations
        ),

        "source_transcript_records": (
            conversation_analytics.data_quality.source_records
        ),

        "attributed_conversations": (
            users.attributed_conversations
        ),

        "unmapped_agent_conversations": (
            conversation.unmapped_conversations
        ),
    }

    values.update(
        _build_metrics(
            conversation_analytics.conversations,
            token_lookup,
        )
    )

    costs = cost_analytics.overview

    values.update(
        modeled_cost_usd=costs.total.cost_usd,

        modeled_cost_inr=costs.total.cost_inr,

        reported_token_cost_usd=costs.reported.cost_usd,

        reported_token_cost_inr=costs.reported.cost_inr,

        estimated_token_cost_usd=costs.estimated.cost_usd,

        estimated_token_cost_inr=costs.estimated.cost_inr,
    )

    for name in (
        "reported_tokens",
        "estimated_tokens",
        "total_selected_tokens",
        "reported_conversations",
        "estimated_conversations",
        "unavailable_conversations",
    ):

        if values[name] != getattr(
            token_analytics.kpis,
            name,
        ):

            raise CopilotStudioSyncValidationError(
                f"Overview token reconciliation failed: {name}."
            )

    return _filter_model_fields(
        CopilotStudioSyncRun,
        values,
    )


# ============================================================
# SECTION 13 - Build Persistence Payload
# ============================================================

def build_copilot_studio_snapshot_payload(
    *,
    agent_inventory,
    component_inventory,
    conversation_analytics,
    user_analytics,
    token_analytics,
    cost_analytics,
) -> CopilotStudioSnapshotPayload:

    environments = set(
        conversation_analytics.environments
    )

    for analytics in (
        agent_inventory,
        component_inventory,
        user_analytics,
        token_analytics,
        cost_analytics,
    ):

        if set(analytics.environments) != environments:

            raise CopilotStudioSyncValidationError(
                "Analytics environment scope mismatch."
            )

    for analytics in (
        user_analytics,
        token_analytics,
        cost_analytics,
    ):

        if (
            analytics.period_start
            != conversation_analytics.period_start

            or analytics.period_end
            != conversation_analytics.period_end

            or analytics.mode
            != conversation_analytics.mode
        ):

            raise CopilotStudioSyncValidationError(
                "Analytics reporting period or mode mismatch."
            )

    if cost_analytics.configuration.official_billing:

        raise CopilotStudioSyncValidationError(
            "Official billing claims are unsupported."
        )

    token_lookup = _match_conversation_tokens(
        conversation_analytics,
        token_analytics,
    )

    overview = _build_overview(
        agent_inventory,
        component_inventory,
        conversation_analytics,
        user_analytics,
        token_analytics,
        cost_analytics,
        token_lookup,
    )

    agents = _build_agent_rows(
        agent_inventory,
        component_inventory,
        conversation_analytics.conversations,
        token_lookup,
    )

    daily = _build_daily_rows(
        conversation_analytics,
        user_analytics,
        token_lookup,
    )

    environments = _build_environment_rows(
        agent_inventory,
        component_inventory,
        conversation_analytics,
        user_analytics,
        token_lookup,
    )

    return CopilotStudioSnapshotPayload(
        overview=overview,

        agents=agents,

        daily=daily,

        employees=(),

        departments=(),

        environments=environments,
    )


# ============================================================
# SECTION 14 - Retrieve and Build Analytics
# ============================================================

def collect_copilot_studio_snapshot(
    *,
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
) -> CopilotStudioSnapshotPayload:

    if mode not in SUPPORTED_MODES:

        raise CopilotStudioSyncValidationError(
            "Unsupported reporting mode."
        )

    start, end = _resolve_period(
        days,
        start_date,
        end_date,
    )

    environments = _resolve_environments(
        environment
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
    # Component inventory
    # --------------------------------------------------------

    component_inventory = (
        get_copilot_studio_component_inventory(
            environment=environment,
            agent_inventory=agent_inventory,
        )
    )

    # --------------------------------------------------------
    # Retrieve transcripts once
    # --------------------------------------------------------

    records = tuple(
        _retrieve_conversation_records(
            environments,
            start,
            end,
        )
    )

    try:

        # ----------------------------------------------------
        # Conversation analytics
        # ----------------------------------------------------

        conversation_analytics = (
            build_copilot_studio_conversation_analytics(
                records,

                agent_inventory=agent_inventory,

                start_date=start,

                end_date=end,

                mode=mode,
            )
        )

        # ----------------------------------------------------
        # Token analytics from the same records
        # ----------------------------------------------------

        token_analytics = (
            build_copilot_studio_token_analytics(
                records,

                agent_inventory=agent_inventory,

                start_date=start,

                end_date=end,

                mode=mode,
            )
        )

    finally:

        # Release the raw transcript collection.
        del records

    # --------------------------------------------------------
    # Microsoft Graph identity analytics
    # --------------------------------------------------------

    user_analytics = (
        get_copilot_studio_user_analytics(
            environment=environment,

            start_date=start,

            end_date=end,

            mode=mode,

            conversation_analytics=conversation_analytics,
        )
    )

    # --------------------------------------------------------
    # Internal modeled costs
    # --------------------------------------------------------

    cost_analytics = (
        build_copilot_studio_cost_analytics(
            token_analytics,

            configuration=configuration,
        )
    )

    # --------------------------------------------------------
    # Map analytics into database contract
    # --------------------------------------------------------

    return build_copilot_studio_snapshot_payload(
        agent_inventory=agent_inventory,

        component_inventory=component_inventory,

        conversation_analytics=conversation_analytics,

        user_analytics=user_analytics,

        token_analytics=token_analytics,

        cost_analytics=cost_analytics,
    )


# ============================================================
# SECTION 15 - Execute Synchronization
# ============================================================

def sync_copilot_studio_analytics(
    db: Session,
    *,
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
) -> CopilotStudioSyncResult:

    if db.in_transaction():

        raise CopilotStudioSyncValidationError(
            "Synchronization requires a dedicated session."
        )

    if mode not in SUPPORTED_MODES:

        raise CopilotStudioSyncValidationError(
            "Unsupported reporting mode."
        )

    start, end = _resolve_period(
        days,
        start_date,
        end_date,
    )

    environments = _resolve_environments(
        environment
    )

    environment_scope = (
        "ALL"
        if len(environments) > 1
        else environments[0]
    )

    configuration = build_cost_configuration(
        usd_to_inr_rate=usd_to_inr_rate,

        exchange_rate_date=exchange_rate_date,

        cost_per_token_usd=cost_per_token_usd,
    )

    # --------------------------------------------------------
    # Create and commit synchronization tracking record.
    # --------------------------------------------------------

    try:

        run = create_copilot_studio_sync_run(
            db,

            period_start=start,

            period_end=end,

            mode=mode,

            environment_scope=environment_scope,

            cost_per_token_usd=(
                configuration.cost_per_token_usd
            ),

            usd_to_inr_rate=(
                configuration.usd_to_inr_rate
            ),

            exchange_rate_date=(
                configuration.exchange_rate_date
            ),
        )

        run_id = run.id

        db.commit()

    except Exception:

        db.rollback()

        raise CopilotStudioSyncExecutionError(
            "Synchronization run creation failed."
        ) from None

    failure_code = "SOURCE_RETRIEVAL_FAILED"

    try:

        # ----------------------------------------------------
        # External API retrieval occurs without an open
        # database write transaction.
        # ----------------------------------------------------

        payload = collect_copilot_studio_snapshot(
            environment=environment,

            start_date=start,

            end_date=end,

            mode=mode,

            usd_to_inr_rate=(
                configuration.usd_to_inr_rate
            ),

            exchange_rate_date=(
                configuration.exchange_rate_date
            ),

            cost_per_token_usd=(
                configuration.cost_per_token_usd
            ),
        )

        failure_code = "PERSISTENCE_FAILED"

        # ----------------------------------------------------
        # Employee and department rows remain disabled.
        # ----------------------------------------------------

        policy = CopilotStudioPersistencePolicy()

        result = persist_copilot_studio_snapshot(
            db,

            sync_run_id=run_id,

            payload=payload,

            policy=policy,
        )

        overview = payload.overview

        response = CopilotStudioSyncResult(
            sync_run_id=result.sync_run_id,

            run_uuid=result.run_uuid,

            status=result.status,

            mode=mode,

            environment_scope=environment_scope,

            period_start=start,

            period_end=end,

            total_agents=overview["total_agents"],

            total_components=overview["total_components"],

            total_topics=overview["total_topics"],

            total_conversations=(
                overview["total_conversations"]
            ),

            total_sessions=overview["total_sessions"],

            active_employees=overview["active_employees"],

            reported_tokens=overview["reported_tokens"],

            estimated_tokens=overview["estimated_tokens"],

            total_selected_tokens=(
                overview["total_selected_tokens"]
            ),

            modeled_cost_usd=overview["modeled_cost_usd"],

            modeled_cost_inr=overview["modeled_cost_inr"],

            employees_saved=result.employees_saved,

            departments_saved=result.departments_saved,

            daily_records_saved=(
                result.daily_records_saved
            ),

            environments_saved=(
                result.environments_saved
            ),

            completed_at=result.completed_at,

            official_billing=False,
        )

        db.commit()

        return response

    except Exception as error:

        db.rollback()

        if isinstance(
            error,
            CopilotStudioPrivacyError,
        ):

            failure_code = "PRIVACY_VALIDATION_FAILED"

        elif isinstance(
            error,
            (
                CopilotStudioSyncValidationError,
                CopilotStudioSnapshotValidationError,
            ),
        ):

            failure_code = "ANALYTICS_VALIDATION_FAILED"

        try:

            mark_copilot_studio_sync_failed(
                db,

                sync_run_id=run_id,

                failure_code=failure_code,
            )

            db.commit()

        except Exception:

            db.rollback()

            raise CopilotStudioSyncExecutionError(
                f"Synchronization {run_id} failed; "
                "failure status could not be recorded."
            ) from None

        raise CopilotStudioSyncExecutionError(
            f"Synchronization {run_id} failed: "
            f"{failure_code}."
        ) from None