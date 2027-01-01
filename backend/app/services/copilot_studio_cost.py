"""
AI Usage Pulse
Copilot Studio Cost Analytics Service.

Internal modeled cost calculations based on reported
and estimated token consumption.

This service does not represent official Microsoft billing.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, date, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Iterable

from app.services.copilot_studio_tokens import (
    CopilotStudioTokenAnalytics,
    get_copilot_studio_token_analytics,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

DEFAULT_COST_PER_TOKEN_USD = Decimal("0.01")

DEFAULT_REPORTING_DAYS = 28

CURRENCY_PRECISION = Decimal("0.01")

COST_MODEL = "internal_token_based_estimation"

MAX_TOKEN_COUNT = 10**18


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioCostError(RuntimeError):
    """Base cost analytics exception."""


class CopilotStudioCostValidationError(
    CopilotStudioCostError
):
    """Invalid cost analytics configuration or data."""


# ============================================================
# SECTION 03 - Cost Configuration
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioCostConfiguration:

    cost_per_token_usd: Decimal

    usd_to_inr_rate: Decimal

    exchange_rate_date: date

    cost_model: str = COST_MODEL

    official_billing: bool = False


# ============================================================
# SECTION 04 - Currency Cost Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioCurrencyCost:

    tokens: int | None

    cost_usd: Decimal | None

    cost_inr: Decimal | None


# ============================================================
# SECTION 05 - Cost Breakdown
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioCostBreakdown:

    total: CopilotStudioCurrencyCost

    reported: CopilotStudioCurrencyCost

    estimated: CopilotStudioCurrencyCost

    conversations: int

    reported_conversations: int

    estimated_conversations: int

    unavailable_conversations: int

    coverage_percentage: float | None

    average_cost_usd: Decimal | None

    average_cost_inr: Decimal | None


# ============================================================
# SECTION 06 - Daily Cost Trend
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioDailyCost:

    activity_date: date

    breakdown: CopilotStudioCostBreakdown


# ============================================================
# SECTION 07 - Agent Cost
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentCost:

    environment: str

    agent_id: str

    agent_name: str

    breakdown: CopilotStudioCostBreakdown

    cost_share_percentage: float | None


# ============================================================
# SECTION 08 - Employee Sender Cost
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioSenderCost:

    sender_object_id: str = field(repr=False)

    breakdown: CopilotStudioCostBreakdown


# ============================================================
# SECTION 09 - Environment Cost
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEnvironmentCost:

    environment: str

    breakdown: CopilotStudioCostBreakdown

    cost_share_percentage: float | None


# ============================================================
# SECTION 10 - Complete Cost Analytics
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioCostAnalytics:

    generated_at: datetime

    period_start: datetime

    period_end: datetime

    mode: str

    environments: tuple[str, ...]

    configuration: CopilotStudioCostConfiguration

    overview: CopilotStudioCostBreakdown

    daily_trend: tuple[
        CopilotStudioDailyCost, ...
    ]

    agent_costs: tuple[
        CopilotStudioAgentCost, ...
    ]

    environment_costs: tuple[
        CopilotStudioEnvironmentCost, ...
    ]

    sender_costs: tuple[
        CopilotStudioSenderCost, ...
    ] = field(repr=False)

    unmapped_agent_cost: CopilotStudioCurrencyCost

    unattributed_sender_cost: CopilotStudioCurrencyCost


# ============================================================
# SECTION 11 - Decimal Validation
# ============================================================

def _positive_decimal(
    value: Decimal | str | int,
    name: str,
    maximum: Decimal,
) -> Decimal:

    if isinstance(value, (bool, float)):

        raise CopilotStudioCostValidationError(
            f"{name} requires an exact decimal value."
        )

    try:

        result = Decimal(value)

    except (
        InvalidOperation,
        ValueError,
        TypeError,
    ):

        raise CopilotStudioCostValidationError(
            f"Invalid {name}."
        ) from None

    if (
        not result.is_finite()
        or result <= 0
        or result > maximum
    ):

        raise CopilotStudioCostValidationError(
            f"Invalid {name}."
        )

    return result


def _validate_tokens(
    tokens: int | None,
) -> int | None:

    if tokens is None:

        return None

    if (
        type(tokens) is not int
        or tokens < 0
        or tokens > MAX_TOKEN_COUNT
    ):

        raise CopilotStudioCostValidationError(
            "Invalid token count."
        )

    return tokens


def _round_currency(
    value: Decimal,
) -> Decimal:

    return value.quantize(
        CURRENCY_PRECISION,
        rounding=ROUND_HALF_UP,
    )


def _optional_sum(
    values: Iterable[int | None],
) -> int | None:

    available = [
        _validate_tokens(value)
        for value in values
        if value is not None
    ]

    return sum(available) if available else None


# ============================================================
# SECTION 12 - Configuration Builder
# ============================================================

def build_cost_configuration(
    *,
    usd_to_inr_rate: Decimal | str | int,
    exchange_rate_date: date,
    cost_per_token_usd: Decimal | str | int = (
        DEFAULT_COST_PER_TOKEN_USD
    ),
) -> CopilotStudioCostConfiguration:

    token_rate = _positive_decimal(
        cost_per_token_usd,
        "cost per token",
        Decimal("1000"),
    )

    exchange_rate = _positive_decimal(
        usd_to_inr_rate,
        "USD to INR exchange rate",
        Decimal("100000"),
    )

    if (
        not isinstance(exchange_rate_date, date)
        or isinstance(exchange_rate_date, datetime)
        or exchange_rate_date > datetime.now(
            timezone.utc
        ).date()
    ):

        raise CopilotStudioCostValidationError(
            "Invalid exchange rate date."
        )

    return CopilotStudioCostConfiguration(
        cost_per_token_usd=token_rate,
        usd_to_inr_rate=exchange_rate,
        exchange_rate_date=exchange_rate_date,
    )


# ============================================================
# SECTION 13 - Currency Calculation
# ============================================================

def calculate_token_cost(
    tokens: int | None,
    configuration: CopilotStudioCostConfiguration,
) -> CopilotStudioCurrencyCost:

    tokens = _validate_tokens(tokens)

    if tokens is None:

        return CopilotStudioCurrencyCost(
            tokens=None,
            cost_usd=None,
            cost_inr=None,
        )

    usd = (
        Decimal(tokens)
        * configuration.cost_per_token_usd
    )

    inr = (
        usd
        * configuration.usd_to_inr_rate
    )

    return CopilotStudioCurrencyCost(
        tokens=tokens,
        cost_usd=_round_currency(usd),
        cost_inr=_round_currency(inr),
    )


# ============================================================
# SECTION 14 - Percentage Calculation
# ============================================================

def _percentage(
    numerator: int | None,
    denominator: int | None,
) -> float | None:

    if (
        numerator is None
        or denominator is None
        or denominator <= 0
    ):

        return None

    return round(
        numerator * 100 / denominator,
        2,
    )


# ============================================================
# SECTION 15 - Cost Breakdown Builder
# ============================================================

def _build_breakdown(
    *,
    total_tokens: int | None,
    reported_tokens: int | None,
    estimated_tokens: int | None,
    conversations: int,
    reported_conversations: int,
    estimated_conversations: int,
    unavailable_conversations: int,
    configuration: CopilotStudioCostConfiguration,
) -> CopilotStudioCostBreakdown:

    counts = (
        conversations,
        reported_conversations,
        estimated_conversations,
        unavailable_conversations,
    )

    if any(
        type(value) is not int or value < 0
        for value in counts
    ):

        raise CopilotStudioCostValidationError(
            "Invalid conversation counts."
        )

    covered = (
        reported_conversations
        + estimated_conversations
    )

    if (
        covered + unavailable_conversations
        != conversations
    ):

        raise CopilotStudioCostValidationError(
            "Conversation source reconciliation failed."
        )

    total_tokens = _validate_tokens(total_tokens)

    reported_tokens = _validate_tokens(reported_tokens)

    estimated_tokens = _validate_tokens(estimated_tokens)

    if (
        (reported_tokens is None)
        != (reported_conversations == 0)
    ):

        raise CopilotStudioCostValidationError(
            "Reported token availability mismatch."
        )

    if (
        (estimated_tokens is None)
        != (estimated_conversations == 0)
    ):

        raise CopilotStudioCostValidationError(
            "Estimated token availability mismatch."
        )

    expected = _optional_sum(
        (reported_tokens, estimated_tokens)
    )

    if expected != total_tokens:

        raise CopilotStudioCostValidationError(
            "Token reconciliation failed."
        )

    total = calculate_token_cost(
        total_tokens,
        configuration,
    )

    reported = calculate_token_cost(
        reported_tokens,
        configuration,
    )

    estimated = calculate_token_cost(
        estimated_tokens,
        configuration,
    )

    average_usd = None

    average_inr = None

    if total_tokens is not None and covered > 0:

        raw_usd = (
            Decimal(total_tokens)
            * configuration.cost_per_token_usd
        )

        average_usd = _round_currency(
            raw_usd / Decimal(covered)
        )

        average_inr = _round_currency(
            raw_usd
            * configuration.usd_to_inr_rate
            / Decimal(covered)
        )

    return CopilotStudioCostBreakdown(
        total=total,
        reported=reported,
        estimated=estimated,
        conversations=conversations,
        reported_conversations=reported_conversations,
        estimated_conversations=estimated_conversations,
        unavailable_conversations=unavailable_conversations,
        coverage_percentage=_percentage(
            covered,
            conversations,
        ),
        average_cost_usd=average_usd,
        average_cost_inr=average_inr,
    )


# ============================================================
# SECTION 16 - Group Cost Adapter
# ============================================================

def _group_breakdown(
    item,
    configuration: CopilotStudioCostConfiguration,
) -> CopilotStudioCostBreakdown:

    return _build_breakdown(
        total_tokens=item.total_tokens,
        reported_tokens=item.reported_tokens,
        estimated_tokens=item.estimated_tokens,
        conversations=item.conversations,
        reported_conversations=item.reported_conversations,
        estimated_conversations=item.estimated_conversations,
        unavailable_conversations=item.unavailable_conversations,
        configuration=configuration,
    )


# ============================================================
# SECTION 17 - Complete Cost Analytics Builder
# ============================================================

def build_copilot_studio_cost_analytics(
    token_analytics: CopilotStudioTokenAnalytics,
    *,
    configuration: CopilotStudioCostConfiguration,
) -> CopilotStudioCostAnalytics:

    configuration = build_cost_configuration(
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

    kpis = token_analytics.kpis

    overview = _build_breakdown(
        total_tokens=kpis.total_selected_tokens,
        reported_tokens=kpis.reported_tokens,
        estimated_tokens=kpis.estimated_tokens,
        conversations=kpis.total_conversations,
        reported_conversations=kpis.reported_conversations,
        estimated_conversations=kpis.estimated_conversations,
        unavailable_conversations=kpis.unavailable_conversations,
        configuration=configuration,
    )

    daily_trend = tuple(

        CopilotStudioDailyCost(
            activity_date=item.activity_date,
            breakdown=_group_breakdown(
                item,
                configuration,
            ),
        )

        for item in token_analytics.daily_trend
    )

    agent_costs = tuple(

        CopilotStudioAgentCost(
            environment=item.environment,
            agent_id=item.agent_id,
            agent_name=item.agent_name,
            breakdown=_group_breakdown(
                item,
                configuration,
            ),
            cost_share_percentage=_percentage(
                item.total_tokens,
                kpis.total_selected_tokens,
            ),
        )

        for item in token_analytics.agent_usage
    )

    environment_costs = tuple(

        CopilotStudioEnvironmentCost(
            environment=item.environment,
            breakdown=_group_breakdown(
                item,
                configuration,
            ),
            cost_share_percentage=_percentage(
                item.total_tokens,
                kpis.total_selected_tokens,
            ),
        )

        for item in token_analytics.environment_usage
    )

    sender_costs = tuple(

        CopilotStudioSenderCost(
            sender_object_id=item.sender_object_id,
            breakdown=_group_breakdown(
                item,
                configuration,
            ),
        )

        for item in token_analytics.sender_usage
    )

    mapped_agents = {
        (item.environment, item.agent_id)
        for item in agent_costs
    }

    unmapped_tokens = _optional_sum(

        item.selected_total_tokens

        for item in token_analytics.conversations

        if (
            item.environment,
            item.agent_id,
        ) not in mapped_agents

        or item.agent_name is None
    )

    unattributed_tokens = _optional_sum(

        item.selected_total_tokens

        for item in token_analytics.conversations

        if item.sender_object_id is None
    )

    unmapped_agent_cost = calculate_token_cost(
        unmapped_tokens,
        configuration,
    )

    unattributed_sender_cost = calculate_token_cost(
        unattributed_tokens,
        configuration,
    )

    # Reconcile token totals before currency rounding.

    expected = kpis.total_selected_tokens or 0

    daily_total = sum(
        item.breakdown.total.tokens or 0
        for item in daily_trend
    )

    environment_total = sum(
        item.breakdown.total.tokens or 0
        for item in environment_costs
    )

    agent_total = (
        sum(
            item.breakdown.total.tokens or 0
            for item in agent_costs
        )
        + (unmapped_tokens or 0)
    )

    sender_total = (
        sum(
            item.breakdown.total.tokens or 0
            for item in sender_costs
        )
        + (unattributed_tokens or 0)
    )

    for name, value in (
        ("Daily", daily_total),
        ("Environment", environment_total),
        ("Agent", agent_total),
        ("Sender", sender_total),
    ):

        if value != expected:

            raise CopilotStudioCostValidationError(
                f"{name} cost reconciliation failed."
            )

    return CopilotStudioCostAnalytics(
        generated_at=datetime.now(timezone.utc),
        period_start=token_analytics.period_start,
        period_end=token_analytics.period_end,
        mode=token_analytics.mode,
        environments=token_analytics.environments,
        configuration=configuration,
        overview=overview,
        daily_trend=daily_trend,
        agent_costs=agent_costs,
        environment_costs=environment_costs,
        sender_costs=sender_costs,
        unmapped_agent_cost=unmapped_agent_cost,
        unattributed_sender_cost=unattributed_sender_cost,
    )


# ============================================================
# SECTION 18 - Live Cost Analytics
# ============================================================

def get_copilot_studio_cost_analytics(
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
) -> CopilotStudioCostAnalytics:

    configuration = build_cost_configuration(
        usd_to_inr_rate=usd_to_inr_rate,
        exchange_rate_date=exchange_rate_date,
        cost_per_token_usd=cost_per_token_usd,
    )

    token_analytics = get_copilot_studio_token_analytics(
        environment=environment,
        days=days,
        start_date=start_date,
        end_date=end_date,
        mode=mode,
    )

    return build_copilot_studio_cost_analytics(
        token_analytics,
        configuration=configuration,
    )