from datetime import UTC, date, datetime
from typing import TypeAlias

from pydantic import BaseModel, ConfigDict, Field

from sqlalchemy.orm import Session

from app.core.config import settings

from app.schemas.report_exports import (
    ReportDatasetMetadata,
    ReportExportRequest,
    ReportPeriod,
    ReportPreviewResponse,
    ReportPreviewSection,
    ReportProduct,
    ReportTemplate,
)

from app.services.dashboard import (
    get_dashboard_overview,
    get_dashboard_trends,
    get_department_breakdown,
    get_department_license_breakdown,
)

from app.services.license_history import (
    get_license_history,
)

from app.services.seat_optimization_history import (
    get_seat_optimization_history,
)

from app.services.recommendations import (
    build_recommendation_report,
)


# ============================================================
# SECTION 01 - Report Configuration
# ============================================================


_REPORT_TITLES = {

    ReportTemplate.EXECUTIVE_SUMMARY:
        "Executive Summary",

    ReportTemplate.COPILOT_ADOPTION:
        "Copilot Adoption",

    ReportTemplate.TEAMS_PREMIUM:
        "Teams Premium",

    ReportTemplate.USERS_DEPARTMENTS:
        "Users & Departments",

    ReportTemplate.SEAT_OPTIMIZATION:
        "Seat Optimization",

    ReportTemplate.COMPLETE_REPORT:
        "Complete Report",
}


_PERIOD_DAYS = {

    ReportPeriod.D7: 7,

    ReportPeriod.D30: 30,

    ReportPeriod.D90: 90,
}


_SUPPORTED_PRODUCTS = frozenset({
    "paid_copilot",
    "teams_premium",
})


# ============================================================
# SECTION 02 - Collection Exceptions
# ============================================================


class ReportDataUnavailableError(Exception):

    """Approved analytics data is unavailable."""


class ReportDataValidationError(Exception):

    """Report data failed consistency validation."""


# ============================================================
# SECTION 03 - Internal Report Data Structures
# ============================================================


ReportValue: TypeAlias = (
    str
    | int
    | float
    | bool
    | date
    | None
)


class ReportTable(BaseModel):

    """
    Validated tabular data shared by report renderers.
    """

    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False,
    )

    section_id: str = Field(
        min_length=1,
        max_length=80,
        pattern=r"^[a-z][a-z0-9_]*$",
    )

    title: str = Field(
        min_length=1,
        max_length=150,
    )

    description: str = Field(
        min_length=1,
        max_length=1000,
    )

    columns: list[str] = Field(
        min_length=1,
    )

    rows: list[
        dict[str, ReportValue]
    ] = Field(
        default_factory=list,
    )

    data_available: bool


class CollectedReportData(BaseModel):

    """
    Internal report generation dataset.

    This object is intended for authorized backend
    report generation and preview processing.
    """

    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False,
    )

    report_title: str

    generated_at: datetime

    configuration: ReportExportRequest

    data_available: bool

    datasets: list[
        ReportDatasetMetadata
    ] = Field(
        default_factory=list,
    )

    sections: list[ReportTable] = Field(
        default_factory=list,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
    )


# ============================================================
# SECTION 04 - Validation Helpers
# ============================================================


def _require_privacy_release() -> None:

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise ReportDataUnavailableError(
            "Analytics data release is unavailable."
        )


def _matches_product(
    category: str,
    product: ReportProduct,
) -> bool:

    if category not in _SUPPORTED_PRODUCTS:
        return False

    return (
        product == ReportProduct.ALL
        or category == product.value
    )


def _unique_limitations(
    limitations: list[str],
) -> list[str]:

    return list(
        dict.fromkeys(
            item.strip()
            for item in limitations
            if isinstance(item, str)
            and item.strip()
        )
    )


def _percentage(
    numerator: int | None,
    denominator: int | None,
) -> float | None:

    if (
        numerator is None
        or denominator is None
        or denominator <= 0
        or numerator < 0
        or numerator > denominator
    ):

        return None

    return round(
        numerator / denominator * 100,
        2,
    )


def _latest_date(
    values: list[date],
) -> date | None:

    return max(values) if values else None


def _create_table(
    *,
    section_id: str,
    title: str,
    description: str,
    columns: list[str],
    rows: list[dict[str, ReportValue]],
) -> ReportTable:

    if len(columns) != len(set(columns)):

        raise ReportDataValidationError(
            "Duplicate report columns detected."
        )

    expected_columns = set(columns)

    for row in rows:

        if set(row) != expected_columns:

            raise ReportDataValidationError(
                "Report row columns are inconsistent."
            )

    return ReportTable(
        section_id=section_id,
        title=title,
        description=description,
        columns=columns,
        rows=rows,
        data_available=bool(rows),
    )


# ============================================================
# SECTION 05 - Main Report Collection Service
# ============================================================


def collect_report_data(
    db: Session,
    *,
    configuration: ReportExportRequest,
    allow_recommendations: bool = False,
) -> CollectedReportData:

    """
    Collect approved aggregate analytics for a report.

    The caller must verify the authenticated user's
    permissions before invoking this service.
    """

    _require_privacy_release()

    if not isinstance(
        configuration,
        ReportExportRequest,
    ):

        raise ReportDataValidationError(
            "A validated report configuration "
            "is required."
        )

    configuration = ReportExportRequest.model_validate(
        configuration.model_dump()
    )

    template = configuration.template

    product = configuration.product

    days = _PERIOD_DAYS[
        configuration.period_code
    ]

    generated_at = datetime.now(UTC)

    sections: list[ReportTable] = []

    datasets: list[ReportDatasetMetadata] = []

    limitations: list[str] = []

    include_all = (
        template == ReportTemplate.COMPLETE_REPORT
    )

    include_overview = (
        include_all
        or template in {
            ReportTemplate.EXECUTIVE_SUMMARY,
            ReportTemplate.COPILOT_ADOPTION,
            ReportTemplate.TEAMS_PREMIUM,
            ReportTemplate.SEAT_OPTIMIZATION,
        }
    )

    include_copilot = (
        include_all
        or template in {
            ReportTemplate.EXECUTIVE_SUMMARY,
            ReportTemplate.COPILOT_ADOPTION,
        }
    )

    include_inventory = (
        include_all
        or template in {
            ReportTemplate.EXECUTIVE_SUMMARY,
            ReportTemplate.TEAMS_PREMIUM,
            ReportTemplate.SEAT_OPTIMIZATION,
        }
    )

    include_departments = (
        include_all
        or template
        == ReportTemplate.USERS_DEPARTMENTS
    )

    include_teams_history = (
        include_all
        or template == ReportTemplate.TEAMS_PREMIUM
    )

    include_optimization = (
        include_all
        or template == ReportTemplate.SEAT_OPTIMIZATION
    )

    # Teams Premium PDF and Excel product and department coverage
    if (
        template == ReportTemplate.TEAMS_PREMIUM
        and configuration.format in ("pdf", "xlsx")
        and product == ReportProduct.TEAMS_PREMIUM
    ):
        include_departments = True
        include_optimization = True

    overview = None

    selected_tool_ids: set[int] = set()

    if include_overview:

        overview = get_dashboard_overview(db)

        if overview.data_available:

            selected_tool_ids = {

                item.tool_id

                for item in overview.license_utilization

                if _matches_product(
                    item.product_category,
                    product,
                )
            }


    # ========================================================
    # SECTION 06 - Organizational Copilot Summary
    # ========================================================

    if include_copilot and overview is not None:

        summary_rows: list[
            dict[str, ReportValue]
        ] = []

        available = (
            overview.data_available
            and overview.period_code == "D90"
            and overview.report_refresh_date is not None
        )

        if available:

            metrics = [

                (
                    "Reported Copilot users",
                    overview.reported_users,
                    "Users",
                ),

                (
                    "Active Copilot users",
                    overview.active_users,
                    "Users",
                ),

                (
                    "Copilot adoption rate",
                    _percentage(
                        overview.active_users,
                        overview.reported_users,
                    ),
                    "Percent",
                ),

                (
                    "Total prompts",
                    overview.total_prompts,
                    "Prompts",
                ),

                (
                    "Work chat prompts",
                    overview.prompts_chat_work,
                    "Prompts",
                ),

                (
                    "Web chat prompts",
                    overview.prompts_chat_web,
                    "Prompts",
                ),

                (
                    "Total active days",
                    overview.total_active_days,
                    "User-days",
                ),
            ]

            if any(
                value is not None
                for _, value, _ in metrics
            ):

                summary_rows = [

                    {
                        "metric": label,
                        "value": value,
                        "unit": unit,
                    }

                    for label, value, unit in metrics
                ]

        sections.append(
            _create_table(
                section_id="copilot_summary",
                title="Copilot Overview",
                description=(
                    "Organization-level Microsoft 365 "
                    "Copilot reporting metrics."
                ),
                columns=[
                    "metric",
                    "value",
                    "unit",
                ],
                rows=summary_rows,
            )
        )

        valid_period = (
            overview.period_start is not None
            and overview.period_end is not None
        )

        datasets.append(
            ReportDatasetMetadata(
                dataset_name="Copilot Usage D90",
                data_available=bool(summary_rows),
                latest_data_date=(
                    overview.report_refresh_date
                    if available
                    else None
                ),
                period_start=(
                    overview.period_start
                    if available and valid_period
                    else None
                ),
                period_end=(
                    overview.period_end
                    if available and valid_period
                    else None
                ),
            )
        )

        limitations.extend(
            overview.source_limitations
        )


    # ========================================================
    # SECTION 07 - Copilot Application Activity
    # ========================================================

    if (
        overview is not None
        and (
            include_all
            or template == ReportTemplate.COPILOT_ADOPTION
        )
    ):

        application_rows: list[
            dict[str, ReportValue]
        ] = []

        if (
            overview.data_available
            and overview.period_code == "D90"
            and overview.report_refresh_date is not None
        ):

            observed = (
                overview.observed_app_active_users
                or {}
            )

            if any(
                count is not None
                for count in observed.values()
            ):

                application_rows = [

                    {
                        "application": application,
                        "observed_active_users": count,
                    }

                    for application, count
                    in sorted(observed.items())
                ]

        sections.append(
            _create_table(
                section_id="application_activity",
                title="Copilot Application Activity",
                description=(
                    "Observed application-level "
                    "Copilot activity."
                ),
                columns=[
                    "application",
                    "observed_active_users",
                ],
                rows=application_rows,
            )
        )

        limitations.append(
            "Application user populations may overlap "
            "and must not be summed to calculate "
            "unique active users."
        )


    # ========================================================
    # SECTION 08 - Current License Inventory
    # ========================================================

    if include_inventory and overview is not None:

        inventory_rows: list[
            dict[str, ReportValue]
        ] = []

        inventory_dates: list[date] = []

        seen_tools: set[int] = set()

        if overview.data_available:

            for item in overview.license_utilization:

                if not _matches_product(
                    item.product_category,
                    product,
                ):
                    continue

                if item.tool_id in seen_tools:

                    raise ReportDataValidationError(
                        "Duplicate inventory products "
                        "were detected."
                    )

                seen_tools.add(
                    item.tool_id
                )

                inventory_dates.append(
                    item.snapshot_date
                )

                inventory_rows.append({

                    "product": item.tool_name,

                    "category": item.product_category,

                    "snapshot_date": item.snapshot_date,

                    "enabled_seats": item.purchased_seats,

                    "assigned_seats": item.consumed_seats,

                    "available_seats": item.available_seats,

                    "overallocated_seats": (
                        item.overallocated_seats
                    ),

                    "allocation_percent": (
                        item.utilization_percent
                    ),
                })

        if len(set(inventory_dates)) > 1:

            raise ReportDataValidationError(
                "Current license inventory contains "
                "inconsistent snapshot dates."
            )

        sections.append(
            _create_table(
                section_id="license_inventory",
                title="License Inventory",
                description=(
                    "Current license capacity and allocation "
                    "for the selected products."
                ),
                columns=[
                    "product",
                    "category",
                    "snapshot_date",
                    "enabled_seats",
                    "assigned_seats",
                    "available_seats",
                    "overallocated_seats",
                    "allocation_percent",
                ],
                rows=inventory_rows,
            )
        )

        datasets.append(
            ReportDatasetMetadata(
                dataset_name="License Inventory",
                data_available=bool(inventory_rows),
                latest_data_date=_latest_date(
                    inventory_dates
                ),
            )
        )

        limitations.append(
            "License assignments represent allocation "
            "and do not establish actual product usage."
        )

        limitations.append(
            "Available and overallocated seats are "
            "calculated separately for each product."
        )


    # ========================================================
    # SECTION 09 - Historical Copilot Trends
    # ========================================================

    if include_copilot:

        trends = get_dashboard_trends(db)

        historical = (
            trends.historical_copilot_trend
        )

        trend_rows: list[
            dict[str, ReportValue]
        ] = []

        if (
            historical.data_available
            and historical.period_code == "D90"
        ):

            for observation in historical.observations:

                trend_rows.append({

                    "report_date": (
                        observation.report_date
                    ),

                    "active_users": (
                        observation.active_users
                    ),

                    "adoption_rate": (
                        observation.adoption_rate
                    ),

                    "prompts_submitted": (
                        observation.prompts_submitted
                        if historical.prompts_data_available
                        else None
                    ),

                    "engagement_intensity": (
                        observation.engagement_intensity
                        if historical.engagement_intensity_available
                        else None
                    ),
                })

        sections.append(
            _create_table(
                section_id="copilot_trends",
                title="Copilot Historical Trends",
                description=(
                    "Observed daily Copilot activity "
                    "within the historical reporting window."
                ),
                columns=[
                    "report_date",
                    "active_users",
                    "adoption_rate",
                    "prompts_submitted",
                    "engagement_intensity",
                ],
                rows=trend_rows,
            )
        )

        valid_period = (
            historical.period_start is not None
            and historical.period_end is not None
        )

        datasets.append(
            ReportDatasetMetadata(
                dataset_name="Copilot Historical Trends",
                data_available=bool(trend_rows),
                latest_data_date=(
                    historical.report_refresh_date
                ),
                period_start=(
                    historical.period_start
                    if valid_period
                    else None
                ),
                period_end=(
                    historical.period_end
                    if valid_period
                    else None
                ),
                observed_days=len(trend_rows),
            )
        )

        limitations.extend(
            historical.source_limitations
        )

        limitations.extend(
            trends.source_limitations
        )

        limitations.append(
            "Daily active-user observations must not "
            "be summed to calculate unique D90 users."
        )


    # ========================================================
    # SECTION 10 - Department Adoption
    # ========================================================

    if (
        include_departments
        and product in {
            ReportProduct.ALL,
            ReportProduct.PAID_COPILOT,
        }
    ):

        department_data = get_department_breakdown(
            db
        )

        department_rows: list[
            dict[str, ReportValue]
        ] = []

        if department_data.report_refresh_date is not None:

            for item in department_data.departments:

                department_rows.append({

                    "department": item.department,

                    "reported_users": (
                        item.reported_users
                    ),

                    "active_users": (
                        item.copilot_active_users
                    ),

                    "adoption_percent": _percentage(
                        item.copilot_active_users,
                        item.reported_users,
                    ),
                })

        sections.append(
            _create_table(
                section_id="department_adoption",
                title="Department Copilot Adoption",
                description=(
                    "Privacy-filtered department-level "
                    "Copilot adoption."
                ),
                columns=[
                    "department",
                    "reported_users",
                    "active_users",
                    "adoption_percent",
                ],
                rows=department_rows,
            )
        )

        datasets.append(
            ReportDatasetMetadata(
                dataset_name="Department Adoption",
                data_available=bool(department_rows),
                latest_data_date=(
                    department_data.report_refresh_date
                ),
            )
        )

        limitations.extend(
            department_data.source_limitations
        )

        limitations.append(
            "Department adoption is calculated from "
            "reported Copilot users and does not "
            "represent total workforce adoption."
        )


    # ========================================================
    # SECTION 11 - Department License Distribution
    # ========================================================

    if include_departments:

        department_licenses = (
            get_department_license_breakdown(db)
        )

        license_rows: list[
            dict[str, ReportValue]
        ] = []

        department_dates: list[date] = []

        for item in department_licenses.departments:

            if not _matches_product(
                item.product_category,
                product,
            ):
                continue

            department_dates.append(
                item.snapshot_date
            )

            license_rows.append({

                "department": item.department,

                "product": item.tool_name,

                "category": item.product_category,

                "snapshot_date": item.snapshot_date,

                "directory_users": item.directory_users,

                "assigned_seats": item.assigned_seats,

                "assignment_percent": (
                    item.assignment_percent
                ),
            })

        sections.append(
            _create_table(
                section_id="department_licenses",
                title="Department License Distribution",
                description=(
                    "Approved department-level license "
                    "allocation for selected products."
                ),
                columns=[
                    "department",
                    "product",
                    "category",
                    "snapshot_date",
                    "directory_users",
                    "assigned_seats",
                    "assignment_percent",
                ],
                rows=license_rows,
            )
        )

        datasets.append(
            ReportDatasetMetadata(
                dataset_name="Department Licenses",
                data_available=bool(license_rows),
                latest_data_date=_latest_date(
                    department_dates
                ),
            )
        )

        limitations.extend(
            department_licenses.source_limitations
        )


    # ========================================================
    # SECTION 12 - Teams Premium Historical Inventory
    # ========================================================

    if include_teams_history:

        history = get_license_history(
            db,
            days=days,
        )

        history_rows: list[
            dict[str, ReportValue]
        ] = []

        if history.data_available:

            for observation in history.observations:

                history_rows.append({

                    "snapshot_date": (
                        observation.snapshot_date
                    ),

                    "enabled_seats": (
                        observation.enabled_seats
                    ),

                    "assigned_seats": (
                        observation.assigned_seats
                    ),

                    "available_seats": (
                        observation.available_seats
                    ),

                    "overallocated_seats": (
                        observation.overallocated_seats
                    ),

                    "allocation_percent": (
                        observation.allocation_percent
                    ),

                    "product_count": (
                        observation.product_count
                    ),
                })

        sections.append(
            _create_table(
                section_id="teams_license_history",
                title="Teams Premium License History",
                description=(
                    "Historical Teams Premium license "
                    "inventory and allocation."
                ),
                columns=[
                    "snapshot_date",
                    "enabled_seats",
                    "assigned_seats",
                    "available_seats",
                    "overallocated_seats",
                    "allocation_percent",
                    "product_count",
                ],
                rows=history_rows,
            )
        )

        datasets.append(
            ReportDatasetMetadata(
                dataset_name="Teams Premium History",
                data_available=bool(history_rows),
                latest_data_date=(
                    history.latest_snapshot_date
                ),
                period_start=history.period_start,
                period_end=history.period_end,
                observed_days=len(history_rows),
            )
        )

        limitations.extend(
            history.source_limitations
        )


    # ========================================================
    # SECTION 13 - Seat Optimization History
    # ========================================================

    if include_optimization:

        optimization = (
            get_seat_optimization_history(
                db,
                days=days,
            )
        )

        optimization_rows: list[
            dict[str, ReportValue]
        ] = []

        observation_rows: list[
            dict[str, ReportValue]
        ] = []

        if optimization.data_available:

            for item in optimization.products:

                if not _matches_product(
                    item.product_category,
                    product,
                ):
                    continue

                datasets.append(
                    ReportDatasetMetadata(
                        dataset_name=(
                            f"Seat History - {item.tool_name}"
                        ),
                        data_available=item.data_available,
                        latest_data_date=(
                            item.latest_snapshot_date
                        ),
                        period_start=(
                            optimization.window_start
                        ),
                        period_end=(
                            optimization.window_end
                        ),
                        observed_days=item.observed_days,
                    )
                )

                if not item.data_available:
                    continue

                optimization_rows.append({

                    "product": item.tool_name,

                    "category": item.product_category,

                    "requested_days": item.requested_days,

                    "observed_days": item.observed_days,

                    "coverage_complete": (
                        item.coverage_complete
                    ),

                    "minimum_available_seats": (
                        item.minimum_available_seats
                    ),

                    "maximum_available_seats": (
                        item.maximum_available_seats
                    ),

                    "capacity_change": (
                        item.capacity_change
                    ),

                    "overallocation_days": (
                        item.overallocation_days
                    ),

                    "first_snapshot_date": (
                        item.first_snapshot_date
                    ),

                    "latest_snapshot_date": (
                        item.latest_snapshot_date
                    ),
                })

                for observation in item.observations:

                    observation_rows.append({

                        "product": item.tool_name,

                        "category": item.product_category,

                        "snapshot_date": (
                            observation.snapshot_date
                        ),

                        "enabled_seats": (
                            observation.enabled_seats
                        ),

                        "assigned_seats": (
                            observation.assigned_seats
                        ),

                        "available_seats": (
                            observation.available_seats
                        ),

                        "overallocated_seats": (
                            observation.overallocated_seats
                        ),

                        "allocation_percent": (
                            observation.allocation_percent
                        ),
                    })

        sections.append(
            _create_table(
                section_id="seat_optimization",
                title="Seat Optimization Summary",
                description=(
                    "Product-specific spare capacity "
                    "and historical allocation observations."
                ),
                columns=[
                    "product",
                    "category",
                    "requested_days",
                    "observed_days",
                    "coverage_complete",
                    "minimum_available_seats",
                    "maximum_available_seats",
                    "capacity_change",
                    "overallocation_days",
                    "first_snapshot_date",
                    "latest_snapshot_date",
                ],
                rows=optimization_rows,
            )
        )

        sections.append(
            _create_table(
                section_id="seat_inventory_history",
                title="Product Inventory History",
                description=(
                    "Verified daily inventory snapshots "
                    "for individual license products."
                ),
                columns=[
                    "product",
                    "category",
                    "snapshot_date",
                    "enabled_seats",
                    "assigned_seats",
                    "available_seats",
                    "overallocated_seats",
                    "allocation_percent",
                ],
                rows=observation_rows,
            )
        )

        limitations.extend(
            optimization.source_limitations
        )

        limitations.append(
            "Minimum available seats are based on "
            "observed snapshots. Incomplete coverage "
            "does not establish continuous spare capacity."
        )


    # ========================================================
    # SECTION 14 - Recommendations
    # ========================================================

    if configuration.include_recommendations:

        if allow_recommendations is not True:

            limitations.append(
                "Recommendations were excluded because "
                "their export authorization was unavailable."
            )

        elif configuration.period_code != ReportPeriod.D90:

            limitations.append(
                "Recommendations are currently available "
                "for D90 reporting only."
            )

        elif template == ReportTemplate.USERS_DEPARTMENTS:

            limitations.append(
                "Department-specific recommendations "
                "are unavailable for this report."
            )

        else:

            recommendation_report = (
                build_recommendation_report(db)
            )

            recommendation_rows: list[
                dict[str, ReportValue]
            ] = []

            if recommendation_report.data_available:

                for item in recommendation_report.recommendations:

                    if product != ReportProduct.ALL:

                        if (
                            item.tool_id is None
                            or item.tool_id not in selected_tool_ids
                        ):
                            continue

                    if (
                        template in {
                            ReportTemplate.SEAT_OPTIMIZATION,
                            ReportTemplate.TEAMS_PREMIUM,
                        }
                        and item.category != "license_optimization"
                    ):
                        continue

                    recommendation_rows.append({

                        "title": item.title,

                        "category": item.category,

                        "priority": item.priority,

                        "product": item.tool_name,

                        "rationale": item.rationale,

                        "recommended_action": (
                            item.recommended_action
                        ),
                    })

            sections.append(
                _create_table(
                    section_id="recommendations",
                    title="Recommended Actions",
                    description=(
                        "Recommendations derived from "
                        "approved analytics."
                    ),
                    columns=[
                        "title",
                        "category",
                        "priority",
                        "product",
                        "rationale",
                        "recommended_action",
                    ],
                    rows=recommendation_rows,
                )
            )

            datasets.append(
                ReportDatasetMetadata(
                    dataset_name="Recommendations D90",
                    data_available=bool(recommendation_rows),
                    latest_data_date=(
                        recommendation_report.report_refresh_date
                    ),
                )
            )

            limitations.extend(
                recommendation_report.source_limitations
            )


    # ========================================================
    # SECTION 15 - Final Report Validation
    # ========================================================

    section_ids = [
        section.section_id
        for section in sections
    ]

    if len(section_ids) != len(set(section_ids)):

        raise ReportDataValidationError(
            "Duplicate report sections detected."
        )

    data_available = any(
        section.data_available
        for section in sections
        if section.section_id != "recommendations"
    )

    if not data_available:

        sections = [
            section
            for section in sections
            if section.section_id != "recommendations"
        ]

        datasets = [
            dataset
            for dataset in datasets
            if dataset.dataset_name != "Recommendations D90"
        ]

    limitations.extend([

        "Reporting dates may differ across datasets.",

        "Missing or privacy-suppressed values "
        "remain unavailable.",

        "Missing historical observations "
        "are not estimated.",

        "This report contains aggregate analytics "
        "and excludes individual employee records.",
    ])

    return CollectedReportData(

        report_title=_REPORT_TITLES[template],

        generated_at=generated_at,

        configuration=configuration,

        data_available=data_available,

        datasets=datasets,

        sections=sections,

        source_limitations=_unique_limitations(
            limitations
        ),
    )


# ============================================================
# SECTION 16 - Report Preview Metadata
# ============================================================


def build_report_preview(
    report: CollectedReportData,
) -> ReportPreviewResponse:

    _require_privacy_release()

    return ReportPreviewResponse(

        generated_at=report.generated_at,

        configuration=report.configuration,

        report_title=report.report_title,

        data_available=report.data_available,

        datasets=report.datasets,

        sections=[

            ReportPreviewSection(

                section_id=section.section_id,

                title=section.title,

                description=section.description,

                data_available=section.data_available,
            )

            for section in report.sections
        ],

        source_limitations=report.source_limitations,
    )


# ============================================================
# DATA INTEGRITY AND PRIVACY NOTES
# ============================================================
#
# - Existing analytics services remain authoritative.
# - No additional Microsoft Graph requests are made here.
# - No employee-level leaderboard data is collected.
# - Restricted department detail services are excluded.
# - Administrative cost services are excluded.
# - Missing analytics remain null.
# - Product-specific inventory remains separate.
# - Historical observations are never fabricated.
# - Recommendations require explicit backend authorization.
# - D90 aggregates are not converted into shorter periods.
# - Renderers must sanitize untrusted text appropriately.
# - CSV and Excel renderers must prevent formula injection.
# - The caller must enforce authenticated access.
#
# ============================================================