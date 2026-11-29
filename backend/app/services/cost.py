
from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import LicenseInventory, LicensePricing, Tool
from app.schemas.cost import (
    CostOverview,
    CurrencyCostSummary,
    DepartmentCostBreakdown,
    LicenseCostSummary,
)


_SUPPORTED_CATEGORIES = (
    "paid_copilot",
    "teams_premium",
)

_ZERO = Decimal("0")
_TWELVE = Decimal("12")
_HUNDRED = Decimal("100")

_SOURCE_LIMITATIONS = [
    "Financial calculations require verified license pricing.",
    "Graph-enabled seats are not necessarily billable seats.",
    "Monthly equivalent costs are normalized estimates.",
    "Annual projected costs assume unchanged pricing and seat counts.",
    "Different currencies are reported separately.",
    "Unassigned licenses do not automatically represent achievable savings.",
    "Cost per active user requires aligned billing and activity populations.",
    "Potential and realized savings require verified financial evidence.",
]


def _today() -> date:
    return datetime.now(timezone.utc).date()


def _percentage(
    numerator: int,
    denominator: int,
) -> Decimal | None:
    if denominator <= 0:
        return None

    return (
        Decimal(numerator)
        / Decimal(denominator)
        * _HUNDRED
    )


def _get_supported_tools(db: Session) -> list[Tool]:
    return list(
        db.scalars(
            select(Tool)
            .where(
                Tool.is_active.is_(True),
                Tool.product_category.in_(
                    _SUPPORTED_CATEGORIES
                ),
                Tool.graph_sku_id.is_not(None),
            )
            .order_by(Tool.name)
        ).all()
    )


def _get_latest_inventory(
    db: Session,
    tool_id: int,
    as_of_date: date,
) -> LicenseInventory | None:
    return db.scalar(
        select(LicenseInventory)
        .where(
            LicenseInventory.tool_id == tool_id,
            LicenseInventory.snapshot_date <= as_of_date,
        )
        .order_by(
            LicenseInventory.snapshot_date.desc()
        )
        .limit(1)
    )


def _get_verified_pricing(
    db: Session,
    tool_id: int,
    as_of_date: date,
) -> tuple[LicensePricing | None, str | None]:

    records = list(
        db.scalars(
            select(LicensePricing)
            .where(
                LicensePricing.tool_id == tool_id,
                LicensePricing.effective_from <= as_of_date,
                (
                    LicensePricing.effective_to.is_(None)
                    | (
                        LicensePricing.effective_to
                        >= as_of_date
                    )
                ),
            )
            .limit(2)
        ).all()
    )

    if not records:
        return None, "Verified license pricing is unavailable."

    if len(records) != 1:
        return None, "Overlapping pricing periods detected."

    pricing = records[0]

    if (
        not pricing.unit_price.is_finite()
        or pricing.unit_price < _ZERO
        or pricing.billable_seats < 0
    ):
        return None, "Invalid financial pricing values."

    if pricing.billing_period not in ("monthly", "annual"):
        return None, "Unsupported billing period."

    if (
        len(pricing.currency) != 3
        or not pricing.currency.isascii()
        or not pricing.currency.isalpha()
        or pricing.currency != pricing.currency.upper()
    ):
        return None, "Invalid currency format."

    if not pricing.pricing_source.strip():
        return None, "Pricing verification source is missing."

    verified_at = pricing.verified_at

    if verified_at.tzinfo is None:
        return None, "Pricing verification timezone is missing."

    if verified_at > datetime.now(timezone.utc):
        return None, "Pricing verification date is invalid."

    if verified_at.astimezone(timezone.utc).date() > as_of_date:
        return None, "Pricing was not verified by the reporting date."

    return pricing, None


def _calculate_costs(
    pricing: LicensePricing,
) -> tuple[Decimal, Decimal, Decimal]:

    billing_cost = (
        pricing.unit_price
        * Decimal(pricing.billable_seats)
    )

    if pricing.billing_period == "monthly":
        monthly_cost = billing_cost
        annual_cost = billing_cost * _TWELVE
    else:
        annual_cost = billing_cost
        monthly_cost = billing_cost / _TWELVE

    return billing_cost, monthly_cost, annual_cost


def _build_license_summary(
    db: Session,
    tool: Tool,
    as_of_date: date,
) -> LicenseCostSummary:

    result = LicenseCostSummary(
        tool_id=tool.id,
        tool_name=tool.name,
        product_category=tool.product_category,
        source_limitations=list(_SOURCE_LIMITATIONS),
    )

    inventory = _get_latest_inventory(
        db,
        tool.id,
        as_of_date,
    )

    if inventory is not None:
        result.snapshot_date = inventory.snapshot_date
        result.enabled_seats = inventory.purchased_seats
        result.consumed_seats = inventory.consumed_seats

        result.available_seats = max(
            inventory.purchased_seats
            - inventory.consumed_seats,
            0,
        )

        result.overallocated_seats = max(
            inventory.consumed_seats
            - inventory.purchased_seats,
            0,
        )

        result.utilization_percent = _percentage(
            inventory.consumed_seats,
            inventory.purchased_seats,
        )

    else:
        result.source_limitations.append(
            "License inventory is unavailable."
        )

    pricing, pricing_error = _get_verified_pricing(
        db,
        tool.id,
        as_of_date,
    )

    if pricing is None:
        if pricing_error:
            result.source_limitations.append(
                pricing_error
            )

        return result

    billing_cost, monthly_cost, annual_cost = (
        _calculate_costs(pricing)
    )

    result.currency = pricing.currency
    result.billing_period = pricing.billing_period
    result.unit_price = pricing.unit_price
    result.billable_seats = pricing.billable_seats

    result.billing_period_cost = billing_cost
    result.monthly_equivalent_cost = monthly_cost
    result.annual_projected_cost = annual_cost

    result.pricing_effective_from = pricing.effective_from
    result.pricing_effective_to = pricing.effective_to
    result.renewal_date = pricing.renewal_date

    result.pricing_available = True

    # These metrics require additional verified evidence.
    # Matching seat counts alone do not establish alignment.

    result.assigned_license_cost = None
    result.unassigned_license_cost = None

    result.active_users = None
    result.activity_period = None
    result.cost_per_active_user = None

    result.potential_monthly_savings = None
    result.potential_annual_savings = None
    result.realized_savings = None

    return result


def _build_currency_totals(
    licenses: list[LicenseCostSummary],
) -> list[CurrencyCostSummary]:

    totals: dict[str, CurrencyCostSummary] = {}

    for license_record in licenses:

        if (
            not license_record.pricing_available
            or license_record.currency is None
            or license_record.monthly_equivalent_cost is None
            or license_record.annual_projected_cost is None
        ):
            continue

        currency = license_record.currency

        if currency not in totals:
            totals[currency] = CurrencyCostSummary(
                currency=currency,
                monthly_equivalent_cost=_ZERO,
                annual_projected_cost=_ZERO,
                priced_tools=0,
            )

        total = totals[currency]

        total.monthly_equivalent_cost = (
            total.monthly_equivalent_cost
            + license_record.monthly_equivalent_cost
        )

        total.annual_projected_cost = (
            total.annual_projected_cost
            + license_record.annual_projected_cost
        )

        total.priced_tools += 1

    return [
        totals[currency]
        for currency in sorted(totals)
    ]


def get_cost_overview(
    db: Session,
) -> CostOverview:

    as_of_date = _today()

    tools = _get_supported_tools(db)

    licenses = [
        _build_license_summary(
            db,
            tool,
            as_of_date,
        )
        for tool in tools
    ]

    priced_tools = sum(
        1
        for record in licenses
        if record.pricing_available
    )

    total_tools = len(licenses)

    limitations = list(_SOURCE_LIMITATIONS)

    if priced_tools < total_tools:
        limitations.append(
            "Currency totals include only tools with "
            "available verified pricing."
        )

    return CostOverview(
        as_of_date=as_of_date,
        total_tools=total_tools,
        priced_tools=priced_tools,
        unpriced_tools=total_tools - priced_tools,
        data_available=any(
            record.snapshot_date is not None
            or record.pricing_available
            for record in licenses
        ),
        pricing_available=priced_tools > 0,
        pricing_complete=(
            total_tools > 0
            and priced_tools == total_tools
        ),
        currency_totals=_build_currency_totals(
            licenses
        ),
        licenses=licenses,
        source_limitations=limitations,
    )


def get_department_cost_breakdown(
    db: Session,
) -> DepartmentCostBreakdown:

    return DepartmentCostBreakdown(
        as_of_date=_today(),
        departments=[],
        data_available=False,
        source_limitations=[
            "Department cost allocation requires verified "
            "alignment between billed and assigned licenses.",
            "Department financial reporting requires "
            "privacy and access-control approval.",
            "Individual employee costs are not exposed.",
        ],
    )
