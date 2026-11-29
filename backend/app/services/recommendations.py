
from datetime import date

from sqlalchemy.orm import Session

from app.core.config import settings
from app.schemas.recommendation import (
    Recommendation,
    RecommendationReport,
)
from app.services.dashboard import get_dashboard_overview


_SOURCE_LIMITATIONS = [
    (
        "Copilot adoption recommendations use organization-level "
        "Microsoft Graph D90 aggregates."
    ),
    (
        "D90 reports represent rolling-period aggregates, "
        "not daily activity history."
    ),
    (
        "Individual employee activity and performance "
        "recommendations are not supported."
    ),
    (
        "Microsoft Graph does not provide the unlicensed "
        "Copilot Chat usage report."
    ),
    (
        "Microsoft Graph does not provide Teams Premium "
        "feature-level usage."
    ),
    (
        "Graph-enabled seats are not necessarily "
        "contractually billable seats."
    ),
    (
        "Unassigned seats do not automatically represent "
        "achievable financial savings."
    ),
    (
        "Financial pricing and cost information are restricted "
        "to the administrator Cost API."
    ),
    (
        "License recommendations reflect the latest available "
        "inventory snapshot, which may not be current."
    ),
    (
        "Recommendations are advisory and do not automatically "
        "change license assignments."
    ),
]


_PRIORITY_ORDER = {
    "high": 0,
    "medium": 1,
    "low": 2,
}


def build_recommendation_report(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
) -> RecommendationReport:

    if start_date is not None or end_date is not None:
        raise ValueError(
            "Custom date ranges are not supported."
        )

    overview = get_dashboard_overview(db)

    recommendations: list[Recommendation] = []

    source_limitations = list(_SOURCE_LIMITATIONS)

    minimum_group_size = max(
        10,
        settings.PRIVACY_MIN_GROUP_SIZE,
    )

    # -----------------------------------------------------
    # Organization-level Copilot adoption
    # -----------------------------------------------------

    reported_users = overview.reported_users
    active_users = overview.active_users

    if (
        overview.report_refresh_date is not None
        and reported_users is not None
        and reported_users >= minimum_group_size
    ):

        if active_users is None:

            source_limitations.append(
                "Copilot adoption recommendations are "
                "unavailable because activity metrics are "
                "missing or privacy-suppressed."
            )

        elif 0 <= active_users <= reported_users:

            inactive_reported_users = (
                reported_users - active_users
            )

            safe_active_count = (
                active_users == 0
                or active_users >= minimum_group_size
            )

            safe_inactive_count = (
                inactive_reported_users == 0
                or inactive_reported_users
                >= minimum_group_size
            )

            if (
                safe_active_count
                and safe_inactive_count
                and inactive_reported_users
                >= minimum_group_size
            ):

                adoption_percent = round(
                    active_users * 100 / reported_users,
                    1,
                )

                recommendations.append(
                    Recommendation(
                        code="improve_copilot_adoption",
                        title="Improve organization-wide Copilot adoption",
                        category="adoption",
                        priority="medium",
                        rationale=(
                            "The latest D90 Copilot report shows "
                            "that some reported users had no "
                            "recorded activity."
                        ),
                        recommended_action=(
                            "Provide organization-wide Copilot "
                            "training, awareness sessions and "
                            "approved use-case guidance. "
                            "Review aggregate adoption in "
                            "subsequent reporting periods."
                        ),
                        affected_count=inactive_reported_users,
                        evidence={
                            "reported_users": reported_users,
                            "active_users": active_users,
                            "inactive_reported_users": (
                                inactive_reported_users
                            ),
                            "adoption_percent": adoption_percent,
                            "report_period": "D90",
                            "report_refresh_date": (
                                overview.report_refresh_date.isoformat()
                            ),
                        },
                    )
                )

            elif not (
                safe_active_count and safe_inactive_count
            ):

                source_limitations.append(
                    "Copilot adoption recommendations were "
                    "suppressed to protect small groups."
                )

        else:

            source_limitations.append(
                "Copilot activity counts are inconsistent."
            )

    # -----------------------------------------------------
    # Organization-level license optimization
    # -----------------------------------------------------

    snapshot_dates: list[date] = []

    for inventory in overview.license_utilization:

        snapshot_dates.append(
            inventory.snapshot_date
        )

        enabled_seats = inventory.purchased_seats
        consumed_seats = inventory.consumed_seats

        available_seats = max(
            enabled_seats - consumed_seats,
            0,
        )

        overallocated_seats = max(
            consumed_seats - enabled_seats,
            0,
        )

        evidence = {
            "enabled_seats": enabled_seats,
            "consumed_seats": consumed_seats,
            "available_seats": available_seats,
            "overallocated_seats": overallocated_seats,
            "utilization_percent": (
                inventory.utilization_percent
            ),
            "snapshot_date": (
                inventory.snapshot_date.isoformat()
            ),
        }

        # License overallocation warning

        if overallocated_seats > 0:

            recommendations.append(
                Recommendation(
                    code="license_overallocation",
                    title=(
                        f"Review {inventory.tool_name} "
                        "license overallocation"
                    ),
                    category="license_optimization",
                    priority="high",
                    rationale=(
                        "The reported consumed seat count "
                        "exceeds the enabled seat count."
                    ),
                    recommended_action=(
                        "Ask IT or the licensing administrator "
                        "to reconcile the subscription status, "
                        "seat inventory and licensing records."
                    ),
                    tool_id=inventory.tool_id,
                    tool_name=inventory.tool_name,
                    affected_count=overallocated_seats,
                    evidence=evidence,
                )
            )

        # Available seat review

        elif available_seats > 0:

            recommendations.append(
                Recommendation(
                    code="review_available_licenses",
                    title=(
                        f"Review available "
                        f"{inventory.tool_name} licenses"
                    ),
                    category="license_optimization",
                    priority="medium",
                    rationale=(
                        "The latest inventory contains "
                        "enabled seats that are not reported "
                        "as consumed."
                    ),
                    recommended_action=(
                        "Review organizational demand, "
                        "subscription commitments and renewal "
                        "terms with IT or Procurement before "
                        "considering seat reallocation or "
                        "subscription changes."
                    ),
                    tool_id=inventory.tool_id,
                    tool_name=inventory.tool_name,
                    affected_count=available_seats,
                    evidence=evidence,
                )
            )

    # -----------------------------------------------------
    # Data availability recommendations
    # -----------------------------------------------------

    if overview.data_available:

        if overview.report_refresh_date is None:

            recommendations.append(
                Recommendation(
                    code="copilot_report_unavailable",
                    title="Validate Copilot reporting availability",
                    category="data_quality",
                    priority="medium",
                    rationale=(
                        "A usable organization-level Copilot "
                        "D90 aggregate is unavailable."
                    ),
                    recommended_action=(
                        "Review the latest Microsoft Graph "
                        "synchronization status and applicable "
                        "privacy safeguards."
                    ),
                )
            )

        if not overview.license_utilization:

            recommendations.append(
                Recommendation(
                    code="license_inventory_unavailable",
                    title="Validate license inventory availability",
                    category="data_quality",
                    priority="medium",
                    rationale=(
                        "No supported license inventory "
                        "snapshot is currently available."
                    ),
                    recommended_action=(
                        "Review Microsoft Graph license "
                        "inventory synchronization."
                    ),
                )
            )

    # -----------------------------------------------------
    # Deterministic recommendation ordering
    # -----------------------------------------------------

    recommendations.sort(
        key=lambda item: (
            _PRIORITY_ORDER[item.priority],
            item.code,
            item.tool_name or "",
        )
    )

    return RecommendationReport(
        start_date=overview.period_start,
        end_date=overview.period_end,
        period_code="D90",
        report_refresh_date=overview.report_refresh_date,
        license_snapshot_date=(
            max(snapshot_dates)
            if snapshot_dates
            else None
        ),
        data_available=overview.data_available,
        recommendations=recommendations,
        source_limitations=source_limitations,
    )
