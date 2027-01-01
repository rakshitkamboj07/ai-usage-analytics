"""
AI Usage Pulse
Copilot Studio Analytics Persistence Service.

Responsibilities:
    - Create synchronization runs.
    - Persist validated analytics snapshots.
    - Maintain transactional integrity.
    - Prevent duplicate snapshot records.
    - Validate token and modeled cost reconciliation.
    - Enforce employee storage approval.
    - Enforce department privacy thresholds.
    - Retrieve completed synchronization snapshots.

This service does not call external APIs.
Transaction commits are controlled by the calling service.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Mapping, Sequence
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings

from app.models.copilot_studio_analytics import (
    CopilotStudioSyncRun,
    CopilotStudioAgentUsage,
    CopilotStudioDailyUsage,
    CopilotStudioEmployeeUsage,
    CopilotStudioDepartmentUsage,
    CopilotStudioEnvironmentUsage,
)


# ============================================================
# SECTION 01 - Constants
# ============================================================

SUPPORTED_ENVIRONMENTS = (
    "K-HUB-ENV",
    "PREPROD-COPILOT",
)

SUPPORTED_SCOPES = (
    "ALL",
    *SUPPORTED_ENVIRONMENTS,
)

SUPPORTED_MODES = (
    "business",
    "test",
    "all",
)

COST_MODEL = "internal_token_based_estimation"

CURRENCY_PRECISION = Decimal("0.01")

DEFAULT_COST_PER_TOKEN_USD = Decimal("0.01")

MAX_BIGINT = 9223372036854775807

ALLOWED_FAILURE_CODES = {
    "SOURCE_RETRIEVAL_FAILED",
    "ANALYTICS_VALIDATION_FAILED",
    "PRIVACY_VALIDATION_FAILED",
    "PERSISTENCE_FAILED",
    "SYNC_FAILED",
}


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioPersistenceError(RuntimeError):
    """Base persistence exception."""


class CopilotStudioSnapshotValidationError(
    CopilotStudioPersistenceError
):
    """Invalid analytics snapshot."""


class CopilotStudioPrivacyError(
    CopilotStudioPersistenceError
):
    """Privacy requirements were not satisfied."""


class CopilotStudioSnapshotNotFoundError(
    CopilotStudioPersistenceError
):
    """Synchronization snapshot was not found."""


class CopilotStudioSnapshotStateError(
    CopilotStudioPersistenceError
):
    """Invalid synchronization state transition."""


# ============================================================
# SECTION 03 - Persistence Contracts
# ============================================================

@dataclass(frozen=True)
class CopilotStudioPersistencePolicy:

    employee_storage_approved: bool = False

    employee_retention_days: int | None = None

    department_storage_approved: bool = False

    department_retention_days: int | None = None


@dataclass(frozen=True)
class CopilotStudioSnapshotPayload:

    overview: Mapping[str, Any] = field(
        default_factory=dict
    )

    agents: Sequence[Mapping[str, Any]] = field(
        default_factory=tuple
    )

    daily: Sequence[Mapping[str, Any]] = field(
        default_factory=tuple
    )

    employees: Sequence[Mapping[str, Any]] = field(
        default_factory=tuple,
        repr=False,
    )

    departments: Sequence[Mapping[str, Any]] = field(
        default_factory=tuple,
        repr=False,
    )

    environments: Sequence[Mapping[str, Any]] = field(
        default_factory=tuple
    )


@dataclass(frozen=True)
class CopilotStudioPersistenceResult:

    sync_run_id: int

    run_uuid: UUID

    status: str

    agents_saved: int

    daily_records_saved: int

    employees_saved: int

    departments_saved: int

    environments_saved: int

    completed_at: datetime


# ============================================================
# SECTION 04 - Validation Helpers
# ============================================================

def _utc_now() -> datetime:

    return datetime.now(timezone.utc)


def _validate_datetime(
    value: datetime,
    field_name: str,
) -> datetime:

    if not isinstance(value, datetime):

        raise CopilotStudioSnapshotValidationError(
            f"{field_name} must be a datetime."
        )

    if (
        value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise CopilotStudioSnapshotValidationError(
            f"{field_name} must be timezone aware."
        )

    return value.astimezone(timezone.utc)


def _validate_count(
    value: Any,
    field_name: str,
) -> int:

    if (
        isinstance(value, bool)
        or not isinstance(value, int)
        or value < 0
        or value > MAX_BIGINT
    ):

        raise CopilotStudioSnapshotValidationError(
            f"Invalid count: {field_name}."
        )

    return value


def _validate_decimal(
    value: Any,
    field_name: str,
) -> Decimal:

    if isinstance(value, (bool, float)):

        raise CopilotStudioSnapshotValidationError(
            f"Invalid decimal: {field_name}."
        )

    try:

        result = Decimal(str(value))

    except Exception:

        raise CopilotStudioSnapshotValidationError(
            f"Invalid decimal: {field_name}."
        ) from None

    if not result.is_finite():

        raise CopilotStudioSnapshotValidationError(
            f"Non-finite decimal: {field_name}."
        )

    if result < 0:

        raise CopilotStudioSnapshotValidationError(
            f"Negative decimal: {field_name}."
        )

    return result


def _validate_uuid(
    value: Any,
    field_name: str,
) -> UUID:

    try:

        return UUID(str(value))

    except (ValueError, TypeError, AttributeError):

        raise CopilotStudioSnapshotValidationError(
            f"Invalid UUID: {field_name}."
        ) from None


def _validate_text(
    value: Any,
    field_name: str,
    max_length: int = 500,
) -> str:

    if not isinstance(value, str):

        raise CopilotStudioSnapshotValidationError(
            f"Invalid text: {field_name}."
        )

    result = value.strip()

    if (
        not result
        or len(result) > max_length
        or "\x00" in result
    ):

        raise CopilotStudioSnapshotValidationError(
            f"Invalid text length: {field_name}."
        )

    return result


def _validate_retention(
    value: int | None,
    field_name: str,
) -> None:

    if (
        isinstance(value, bool)
        or not isinstance(value, int)
        or value <= 0
    ):

        raise CopilotStudioPrivacyError(
            f"Approved retention required: {field_name}."
        )


# ============================================================
# SECTION 05 - Allowed Model Fields
# ============================================================

PROTECTED_FIELDS = {
    "id",
    "sync_run_id",
    "created_at",
}

PROTECTED_OVERVIEW_FIELDS = {
    *PROTECTED_FIELDS,
    "run_uuid",
    "status",
    "mode",
    "environment_scope",
    "period_start",
    "period_end",
    "started_at",
    "finished_at",
    "failure_code",
    "cost_per_token_usd",
    "usd_to_inr_rate",
    "exchange_rate_date",
    "cost_model",
    "official_billing",
    "tokenizer_encoding",
    "privacy_min_group_size",
}


def _validate_model_fields(
    model: Any,
    values: Mapping[str, Any],
    *,
    overview: bool = False,
) -> dict[str, Any]:

    if not isinstance(values, Mapping):

        raise CopilotStudioSnapshotValidationError(
            "Snapshot row must be a mapping."
        )

    allowed = {
        column.name
        for column in model.__table__.columns
    }

    protected = (
        PROTECTED_OVERVIEW_FIELDS
        if overview
        else PROTECTED_FIELDS
    )

    unexpected = set(values).difference(
        allowed.difference(protected)
    )

    if unexpected:

        raise CopilotStudioSnapshotValidationError(
            "Unexpected or protected snapshot fields."
        )

    return dict(values)


# ============================================================
# SECTION 06 - Token and Cost Reconciliation
# ============================================================

def _calculate_cost(
    tokens: int | None,
    rate: Decimal,
    exchange_rate: Decimal,
) -> tuple[Decimal | None, Decimal | None]:

    if tokens is None:

        return None, None

    raw_usd = Decimal(tokens) * rate

    usd = raw_usd.quantize(
        CURRENCY_PRECISION,
        rounding=ROUND_HALF_UP,
    )

    inr = (
        raw_usd * exchange_rate
    ).quantize(
        CURRENCY_PRECISION,
        rounding=ROUND_HALF_UP,
    )

    return usd, inr


def _reconcile_metrics(
    values: dict[str, Any],
    run: CopilotStudioSyncRun,
) -> dict[str, Any]:

    conversations = _validate_count(
        values.get("total_conversations", 0),
        "total_conversations",
    )

    reported_count = _validate_count(
        values.get("reported_conversations", 0),
        "reported_conversations",
    )

    estimated_count = _validate_count(
        values.get("estimated_conversations", 0),
        "estimated_conversations",
    )

    unavailable_count = _validate_count(
        values.get(
            "unavailable_conversations",
            conversations
            - reported_count
            - estimated_count,
        ),
        "unavailable_conversations",
    )

    if (
        reported_count
        + estimated_count
        + unavailable_count
        != conversations
    ):

        raise CopilotStudioSnapshotValidationError(
            "Conversation token coverage mismatch."
        )

    reported = values.get("reported_tokens")

    estimated = values.get("estimated_tokens")

    if reported is not None:

        reported = _validate_count(
            reported,
            "reported_tokens",
        )

    if estimated is not None:

        estimated = _validate_count(
            estimated,
            "estimated_tokens",
        )

    if (
        (reported_count > 0)
        != (reported is not None)
    ):

        raise CopilotStudioSnapshotValidationError(
            "Reported token availability mismatch."
        )

    if (
        (estimated_count > 0)
        != (estimated is not None)
    ):

        raise CopilotStudioSnapshotValidationError(
            "Estimated token availability mismatch."
        )

    selected = None

    if reported is not None or estimated is not None:

        selected = _validate_count(
            (reported or 0) + (estimated or 0),
            "total_selected_tokens",
        )

    if (
        "total_selected_tokens" in values
        and values["total_selected_tokens"] != selected
    ):

        raise CopilotStudioSnapshotValidationError(
            "Selected token total mismatch."
        )

    values.update(
        total_conversations=conversations,
        reported_conversations=reported_count,
        estimated_conversations=estimated_count,
        unavailable_conversations=unavailable_count,
        reported_tokens=reported,
        estimated_tokens=estimated,
        total_selected_tokens=selected,
    )

    measured = reported_count + estimated_count

    def percentage(count: int) -> Decimal | None:

        if conversations == 0:

            return None

        return (
            Decimal(count)
            * Decimal("100")
            / Decimal(conversations)
        ).quantize(
            Decimal("0.0001"),
            rounding=ROUND_HALF_UP,
        )

    values["token_coverage_percentage"] = percentage(
        measured
    )

    values["reported_coverage_percentage"] = percentage(
        reported_count
    )

    values["estimated_coverage_percentage"] = percentage(
        estimated_count
    )

    values["average_tokens_per_conversation"] = (
        (
            Decimal(selected)
            / Decimal(measured)
        ).quantize(
            Decimal("0.0001"),
            rounding=ROUND_HALF_UP,
        )
        if selected is not None and measured > 0
        else None
    )

    rate = run.cost_per_token_usd

    exchange_rate = run.usd_to_inr_rate

    total_usd, total_inr = _calculate_cost(
        selected,
        rate,
        exchange_rate,
    )

    reported_usd, reported_inr = _calculate_cost(
        reported,
        rate,
        exchange_rate,
    )

    estimated_usd, estimated_inr = _calculate_cost(
        estimated,
        rate,
        exchange_rate,
    )

    expected_costs = {
        "modeled_cost_usd": total_usd,
        "modeled_cost_inr": total_inr,
        "reported_token_cost_usd": reported_usd,
        "reported_token_cost_inr": reported_inr,
        "estimated_token_cost_usd": estimated_usd,
        "estimated_token_cost_inr": estimated_inr,
    }

    for name, expected in expected_costs.items():

        if name in values:

            supplied = values[name]

            if supplied is not None:

                supplied = _validate_decimal(
                    supplied,
                    name,
                )

            if supplied != expected:

                raise CopilotStudioSnapshotValidationError(
                    f"Modeled cost mismatch: {name}."
                )

        values[name] = expected

    if selected is not None and measured > 0:

        average_raw = (
            Decimal(selected)
            * rate
            / Decimal(measured)
        )

        values["average_cost_usd"] = (
            average_raw.quantize(
                CURRENCY_PRECISION,
                rounding=ROUND_HALF_UP,
            )
        )

        values["average_cost_inr"] = (
            average_raw * exchange_rate
        ).quantize(
            CURRENCY_PRECISION,
            rounding=ROUND_HALF_UP,
        )

    else:

        values["average_cost_usd"] = None

        values["average_cost_inr"] = None

    return values


# ============================================================
# SECTION 07 - Conversation Metric Validation
# ============================================================

def _validate_conversation_metrics(
    values: dict[str, Any],
) -> None:

    sessions = _validate_count(
        values.get("total_sessions", 0),
        "total_sessions",
    )

    engagement_fields = (
        "engaged_sessions",
        "unengaged_sessions",
        "unknown_engagement_sessions",
    )

    outcome_fields = (
        "resolved_sessions",
        "abandoned_sessions",
        "escalated_sessions",
        "unresolved_sessions",
        "no_outcome_sessions",
        "other_outcome_sessions",
    )

    for fields in (
        engagement_fields,
        outcome_fields,
    ):

        total = sum(
            _validate_count(
                values.get(name, 0),
                name,
            )
            for name in fields
        )

        if total != sessions:

            raise CopilotStudioSnapshotValidationError(
                "Session classification mismatch."
            )


# ============================================================
# SECTION 08 - Create Synchronization Run
# ============================================================

def create_copilot_studio_sync_run(
    db: Session,
    *,
    period_start: datetime,
    period_end: datetime,
    usd_to_inr_rate: Decimal,
    exchange_rate_date: date,
    mode: str = "business",
    environment_scope: str = "ALL",
    cost_per_token_usd: Decimal = (
        DEFAULT_COST_PER_TOKEN_USD
    ),
    tokenizer_encoding: str = "o200k_base",
    run_uuid: UUID | None = None,
) -> CopilotStudioSyncRun:

    start = _validate_datetime(
        period_start,
        "period_start",
    )

    end = _validate_datetime(
        period_end,
        "period_end",
    )

    if start >= end:

        raise CopilotStudioSnapshotValidationError(
            "Invalid reporting period."
        )

    if end > _utc_now():

        raise CopilotStudioSnapshotValidationError(
            "Reporting period cannot end in the future."
        )

    if mode not in SUPPORTED_MODES:

        raise CopilotStudioSnapshotValidationError(
            "Unsupported reporting mode."
        )

    if environment_scope not in SUPPORTED_SCOPES:

        raise CopilotStudioSnapshotValidationError(
            "Unsupported environment scope."
        )

    token_rate = _validate_decimal(
        cost_per_token_usd,
        "cost_per_token_usd",
    )

    exchange_rate = _validate_decimal(
        usd_to_inr_rate,
        "usd_to_inr_rate",
    )

    if not Decimal("0") < token_rate <= Decimal("1000"):

        raise CopilotStudioSnapshotValidationError(
            "Invalid token rate."
        )

    if not Decimal("0") < exchange_rate <= Decimal("100000"):

        raise CopilotStudioSnapshotValidationError(
            "Invalid exchange rate."
        )

    if token_rate != token_rate.quantize(
        Decimal("0.0000000001")
    ):

        raise CopilotStudioSnapshotValidationError(
            "Token rate exceeds database precision."
        )

    if exchange_rate != exchange_rate.quantize(
        Decimal("0.00000001")
    ):

        raise CopilotStudioSnapshotValidationError(
            "Exchange rate exceeds database precision."
        )

    if (
        type(exchange_rate_date) is not date
        or exchange_rate_date > _utc_now().date()
    ):

        raise CopilotStudioSnapshotValidationError(
            "Invalid exchange rate date."
        )

    privacy_threshold = _validate_count(
        settings.PRIVACY_MIN_GROUP_SIZE,
        "privacy_min_group_size",
    )

    if privacy_threshold < 1:

        raise CopilotStudioPrivacyError(
            "Invalid privacy group threshold."
        )

    run = CopilotStudioSyncRun(
        run_uuid=(
            _validate_uuid(run_uuid, "run_uuid")
            if run_uuid is not None
            else uuid4()
        ),
        status="running",
        mode=mode,
        environment_scope=environment_scope,
        period_start=start,
        period_end=end,
        started_at=_utc_now(),
        cost_per_token_usd=token_rate,
        usd_to_inr_rate=exchange_rate,
        exchange_rate_date=exchange_rate_date,
        cost_model=COST_MODEL,
        official_billing=False,
        tokenizer_encoding=_validate_text(
            tokenizer_encoding,
            "tokenizer_encoding",
            50,
        ),
        privacy_min_group_size=privacy_threshold,
    )

    try:

        with db.begin_nested():

            db.add(run)

            db.flush()

    except IntegrityError:

        raise CopilotStudioPersistenceError(
            "Synchronization run creation failed."
        ) from None

    return run


# ============================================================
# SECTION 09 - Retrieve Synchronization Run
# ============================================================

def get_copilot_studio_sync_run(
    db: Session,
    sync_run_id: int,
    *,
    lock: bool = False,
) -> CopilotStudioSyncRun:

    _validate_count(
        sync_run_id,
        "sync_run_id",
    )

    statement = select(
        CopilotStudioSyncRun
    ).where(
        CopilotStudioSyncRun.id == sync_run_id
    )

    if lock:

        statement = (
            statement
            .with_for_update()
            .execution_options(
                populate_existing=True
            )
        )

    run = db.execute(
        statement
    ).scalar_one_or_none()

    if run is None:

        raise CopilotStudioSnapshotNotFoundError(
            "Synchronization run not found."
        )

    return run


# ============================================================
# SECTION 10 - Privacy Policy
# ============================================================

def _validate_privacy(
    payload: CopilotStudioSnapshotPayload,
    policy: CopilotStudioPersistencePolicy,
) -> None:

    if payload.employees:

        if policy.employee_storage_approved is not True:

            raise CopilotStudioPrivacyError(
                "Employee snapshot storage is not approved."
            )

        _validate_retention(
            policy.employee_retention_days,
            "employee_retention_days",
        )

    if payload.departments:

        if policy.department_storage_approved is not True:

            raise CopilotStudioPrivacyError(
                "Department snapshot storage is not approved."
            )

        _validate_retention(
            policy.department_retention_days,
            "department_retention_days",
        )


# ============================================================
# SECTION 11 - Snapshot Row Preparation
# ============================================================

def _prepare_rows(
    model: Any,
    rows: Sequence[Mapping[str, Any]],
    run: CopilotStudioSyncRun,
    unique_fields: tuple[str, ...],
) -> list[dict[str, Any]]:

    prepared = []

    identities = set()

    for raw in rows:

        values = _validate_model_fields(
            model,
            raw,
        )

        if "environment" in values:

            environment = values["environment"]

            if environment not in SUPPORTED_ENVIRONMENTS:

                raise CopilotStudioSnapshotValidationError(
                    "Unsupported row environment."
                )

            if (
                run.environment_scope != "ALL"
                and environment != run.environment_scope
            ):

                raise CopilotStudioSnapshotValidationError(
                    "Row environment does not match snapshot."
                )

        if model is CopilotStudioAgentUsage:

            values["agent_id"] = _validate_uuid(
                values.get("agent_id"),
                "agent_id",
            )

            values["agent_name"] = _validate_text(
                values.get("agent_name"),
                "agent_name",
            )

        elif model is CopilotStudioDailyUsage:

            activity_date = values.get(
                "activity_date"
            )

            if type(activity_date) is not date:

                raise CopilotStudioSnapshotValidationError(
                    "Invalid activity date."
                )

            if not (
                run.period_start.date()
                <= activity_date
                <= run.period_end.date()
            ):

                raise CopilotStudioSnapshotValidationError(
                    "Activity date outside reporting period."
                )

        elif model is CopilotStudioEmployeeUsage:

            values["employee_object_id"] = (
                _validate_uuid(
                    values.get("employee_object_id"),
                    "employee_object_id",
                )
            )

            values["employee_name"] = _validate_text(
                values.get("employee_name"),
                "employee_name",
            )

            values["department"] = _validate_text(
                values.get("department"),
                "department",
            )

            first = _validate_datetime(
                values.get("first_activity_at"),
                "first_activity_at",
            )

            last = _validate_datetime(
                values.get("last_activity_at"),
                "last_activity_at",
            )

            if not (
                run.period_start
                <= first
                <= last
                < run.period_end
            ):

                raise CopilotStudioSnapshotValidationError(
                    "Employee activity outside reporting period."
                )

            values["first_activity_at"] = first

            values["last_activity_at"] = last

        elif model is CopilotStudioDepartmentUsage:

            values["department_key"] = _validate_text(
                values.get("department_key"),
                "department_key",
            ).casefold()

            values["department_name"] = _validate_text(
                values.get("department_name"),
                "department_name",
            )

            active_employees = _validate_count(
                values.get("active_employees"),
                "active_employees",
            )

            threshold = max(
                run.privacy_min_group_size,
                settings.PRIVACY_MIN_GROUP_SIZE,
            )

            if active_employees < threshold:

                raise CopilotStudioPrivacyError(
                    "Department is below privacy threshold."
                )

            values["privacy_min_group_size"] = (
                threshold
            )

        _validate_conversation_metrics(values)

        values = _reconcile_metrics(
            values,
            run,
        )

        try:

            identity = tuple(
                values[name]
                for name in unique_fields
            )

        except KeyError:

            raise CopilotStudioSnapshotValidationError(
                "Snapshot row identity is incomplete."
            ) from None

        if identity in identities:

            raise CopilotStudioSnapshotValidationError(
                "Duplicate snapshot row detected."
            )

        identities.add(identity)

        prepared.append(values)

    return prepared


# ============================================================
# SECTION 12 - Snapshot Aggregate Reconciliation
# ============================================================

def _validate_aggregate_totals(
    overview: Mapping[str, Any],
    rows: Sequence[Mapping[str, Any]],
    label: str,
) -> None:

    fields = (
        "total_conversations",
        "total_sessions",
        "reported_conversations",
        "estimated_conversations",
        "unavailable_conversations",
        "reported_tokens",
        "estimated_tokens",
        "total_selected_tokens",
    )

    for name in fields:

        expected = overview.get(name)

        available = [
            row[name]
            for row in rows
            if row.get(name) is not None
        ]

        if name.endswith("_tokens"):

            actual = (
                sum(available)
                if available
                else None
            )

        else:

            actual = sum(available)

            expected = expected or 0

        if actual != expected:

            raise CopilotStudioSnapshotValidationError(
                f"{label} reconciliation failed: {name}."
            )


# ============================================================
# SECTION 13 - Persist Complete Snapshot
# ============================================================

def persist_copilot_studio_snapshot(
    db: Session,
    *,
    sync_run_id: int,
    payload: CopilotStudioSnapshotPayload,
    policy: CopilotStudioPersistencePolicy | None = None,
) -> CopilotStudioPersistenceResult:

    policy = (
        policy
        if policy is not None
        else CopilotStudioPersistencePolicy()
    )

    _validate_privacy(
        payload,
        policy,
    )

    try:

        with db.begin_nested():

            run = get_copilot_studio_sync_run(
                db,
                sync_run_id,
                lock=True,
            )

            if run.status != "running":

                raise CopilotStudioSnapshotStateError(
                    "Only running snapshots can be completed."
                )

            overview = _validate_model_fields(
                CopilotStudioSyncRun,
                payload.overview,
                overview=True,
            )

            _validate_conversation_metrics(
                overview
            )

            overview = _reconcile_metrics(
                overview,
                run,
            )

            agents = _prepare_rows(
                CopilotStudioAgentUsage,
                payload.agents,
                run,
                ("environment", "agent_id"),
            )

            daily = _prepare_rows(
                CopilotStudioDailyUsage,
                payload.daily,
                run,
                ("activity_date",),
            )

            employees = _prepare_rows(
                CopilotStudioEmployeeUsage,
                payload.employees,
                run,
                ("employee_object_id",),
            )

            departments = _prepare_rows(
                CopilotStudioDepartmentUsage,
                payload.departments,
                run,
                ("department_key",),
            )

            environments = _prepare_rows(
                CopilotStudioEnvironmentUsage,
                payload.environments,
                run,
                ("environment",),
            )

            expected_environments = (
                set(SUPPORTED_ENVIRONMENTS)
                if run.environment_scope == "ALL"
                else {run.environment_scope}
            )

            actual_environments = {
                row["environment"]
                for row in environments
            }

            if (
                actual_environments
                != expected_environments
            ):

                raise CopilotStudioSnapshotValidationError(
                    "Environment snapshot coverage incomplete."
                )

            _validate_aggregate_totals(
                overview,
                daily,
                "Daily",
            )

            _validate_aggregate_totals(
                overview,
                environments,
                "Environment",
            )

            if len(agents) != overview.get(
                "total_agents",
                0,
            ):

                raise CopilotStudioSnapshotValidationError(
                    "Agent inventory count mismatch."
                )

            if policy.employee_storage_approved:

                if len(employees) != overview.get(
                    "active_employees",
                    0,
                ):

                    raise CopilotStudioSnapshotValidationError(
                        "Employee snapshot count mismatch."
                    )

            for name, value in overview.items():

                setattr(
                    run,
                    name,
                    value,
                )

            groups = (
                (CopilotStudioAgentUsage, agents),
                (CopilotStudioDailyUsage, daily),
                (CopilotStudioEmployeeUsage, employees),
                (
                    CopilotStudioDepartmentUsage,
                    departments,
                ),
                (
                    CopilotStudioEnvironmentUsage,
                    environments,
                ),
            )

            for model, rows in groups:

                if rows:

                    db.add_all(
                        [
                            model(
                                sync_run_id=run.id,
                                **values,
                            )
                            for values in rows
                        ]
                    )

            completed_at = _utc_now()

            run.status = "completed"

            run.finished_at = completed_at

            run.failure_code = None

            db.flush()

            result = CopilotStudioPersistenceResult(
                sync_run_id=run.id,
                run_uuid=run.run_uuid,
                status=run.status,
                agents_saved=len(agents),
                daily_records_saved=len(daily),
                employees_saved=len(employees),
                departments_saved=len(departments),
                environments_saved=len(environments),
                completed_at=completed_at,
            )

    except IntegrityError:

        raise CopilotStudioPersistenceError(
            "Snapshot rejected by database constraints."
        ) from None

    return result


# ============================================================
# SECTION 14 - Failed Synchronization Run
# ============================================================

def mark_copilot_studio_sync_failed(
    db: Session,
    *,
    sync_run_id: int,
    failure_code: str = "SYNC_FAILED",
) -> CopilotStudioSyncRun:

    if failure_code not in ALLOWED_FAILURE_CODES:

        raise CopilotStudioSnapshotValidationError(
            "Unsupported synchronization failure code."
        )

    with db.begin_nested():

        run = get_copilot_studio_sync_run(
            db,
            sync_run_id,
            lock=True,
        )

        if run.status != "running":

            raise CopilotStudioSnapshotStateError(
                "Only running snapshots can be marked failed."
            )

        run.status = "failed"

        run.failure_code = failure_code

        run.finished_at = _utc_now()

        db.flush()

    return run


# ============================================================
# SECTION 15 - Latest Completed Snapshot
# ============================================================

def get_latest_copilot_studio_snapshot(
    db: Session,
    *,
    mode: str = "business",
    environment_scope: str = "ALL",
    period_start: datetime | None = None,
    period_end: datetime | None = None,
) -> CopilotStudioSyncRun | None:

    if mode not in SUPPORTED_MODES:

        raise CopilotStudioSnapshotValidationError(
            "Unsupported reporting mode."
        )

    if environment_scope not in SUPPORTED_SCOPES:

        raise CopilotStudioSnapshotValidationError(
            "Unsupported environment scope."
        )

    statement = select(
        CopilotStudioSyncRun
    ).where(
        CopilotStudioSyncRun.status == "completed",
        CopilotStudioSyncRun.mode == mode,
        CopilotStudioSyncRun.environment_scope
        == environment_scope,
    )

    if period_start is not None:

        statement = statement.where(
            CopilotStudioSyncRun.period_start
            == _validate_datetime(
                period_start,
                "period_start",
            )
        )

    if period_end is not None:

        statement = statement.where(
            CopilotStudioSyncRun.period_end
            == _validate_datetime(
                period_end,
                "period_end",
            )
        )

    statement = statement.order_by(
        CopilotStudioSyncRun.finished_at.desc(),
        CopilotStudioSyncRun.id.desc(),
    ).limit(1)

    return db.execute(
        statement
    ).scalar_one_or_none()