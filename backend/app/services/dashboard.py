
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import Integer, cast, func, select
from sqlalchemy.orm import Session

from app.core.config import settings

from app.models import (
    CopilotUsageAggregate,
    CopilotUsageTrend,
    Department,
    DepartmentLicenseAggregate,
    LicenseInventory,
    Tool,
)

from app.schemas.dashboard import (
    CopilotHistoricalTrend,
    CopilotHistoricalObservation,
    CopilotPeriodSummary,
    DashboardOverview,
    DashboardTrends,
    DepartmentBreakdown,
    DepartmentUsage,
    DepartmentLicenseUsage,
    DepartmentLicenseBreakdown,
    LicenseUtilization,
    DashboardTopUsers,
)


_PERIOD_CODE = "D90"
_PERIOD_DAYS = 90

_SUPPORTED_CATEGORIES = (
    "paid_copilot",
    "teams_premium",
)

_SOURCE_LIMITATIONS = [
    "Copilot usage is based on Microsoft Graph D90 reports.",
    "D90 reports represent period aggregates, not daily history.",
    "Unavailable or privacy-suppressed metrics are returned as null.",
    "Directory headcount is not available from the current aggregate models.",
    "Teams Premium-specific activity metrics are not yet available.",
    "License inventory represents Graph-reported enabled and consumed seats.",
]

_HISTORICAL_SOURCE_LIMITATIONS = (
    "Historical observations are independent of the D90 period summary.",
    "Missing or privacy-suppressed observations must not be treated as zero.",
    "Historical active-user counts must not be summed into monthly unique users.",
)

_TOP_USERS_LIMITATION = (
    "Individual employee usage rankings are disabled "
    "under the aggregate analytics privacy policy."
)


# ============================================================
# DATE AND PRIVACY HELPERS
# ============================================================

def _today() -> date:
    return datetime.now(timezone.utc).date()


def _minimum_group_size() -> int:
    return max(
        10,
        settings.PRIVACY_MIN_GROUP_SIZE,
    )


def _latest_organization_aggregate(
    db: Session,
) -> CopilotUsageAggregate | None:

    aggregate = db.scalar(
        select(CopilotUsageAggregate)
        .where(
            CopilotUsageAggregate.scope == "organization",
            CopilotUsageAggregate.period_code == _PERIOD_CODE,
            CopilotUsageAggregate.report_refresh_date <= _today(),
        )
        .order_by(
            CopilotUsageAggregate.report_refresh_date.desc()
        )
        .limit(1)
    )

    if aggregate is None:
        return None

    if (
        aggregate.reported_users is None
        or aggregate.reported_users < _minimum_group_size()
    ):
        return None

    return aggregate


def _period_start(
    refresh_date: date,
) -> date:

    return refresh_date - timedelta(
        days=_PERIOD_DAYS - 1
    )


def _percentage(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator <= 0:
        return None

    return round(
        numerator * 100 / denominator,
        1,
    )


def _latest_inventory_date(
    db: Session,
) -> date | None:

    return db.scalar(
        select(
            func.max(LicenseInventory.snapshot_date)
        )
        .join(
            Tool,
            Tool.id == LicenseInventory.tool_id,
        )
        .where(
            LicenseInventory.snapshot_date <= _today(),
            Tool.product_category.in_(
                _SUPPORTED_CATEGORIES
            ),
            Tool.graph_sku_id.is_not(None),
            Tool.is_active.is_(True),
        )
    )


# ============================================================
# LICENSE UTILIZATION
# ============================================================

def _get_license_utilization(
    db: Session,
) -> list[LicenseUtilization]:

    snapshot_date = _latest_inventory_date(db)

    if snapshot_date is None:
        return []

    rows = db.execute(
        select(
            Tool.id.label("tool_id"),
            Tool.name.label("tool_name"),
            Tool.product_category,
            LicenseInventory.snapshot_date,
            LicenseInventory.purchased_seats,
            LicenseInventory.consumed_seats,
        )
        .join(
            LicenseInventory,
            LicenseInventory.tool_id == Tool.id,
        )
        .where(
            LicenseInventory.snapshot_date == snapshot_date,
            Tool.product_category.in_(
                _SUPPORTED_CATEGORIES
            ),
            Tool.graph_sku_id.is_not(None),
            Tool.is_active.is_(True),
        )
        .order_by(Tool.name)
    ).all()

    results = []

    for row in rows:

        purchased = row.purchased_seats
        consumed = row.consumed_seats

        results.append(
            LicenseUtilization(
                tool_id=row.tool_id,
                tool_name=row.tool_name,
                product_category=row.product_category,
                snapshot_date=row.snapshot_date,
                purchased_seats=purchased,
                consumed_seats=consumed,
                available_seats=max(
                    purchased - consumed,
                    0,
                ),
                overallocated_seats=max(
                    consumed - purchased,
                    0,
                ),
                utilization_percent=_percentage(
                    consumed,
                    purchased,
                ),
            )
        )

    return results


# ============================================================
# DASHBOARD OVERVIEW
# ============================================================

def get_dashboard_overview(
    db: Session,
) -> DashboardOverview:

    aggregate = _latest_organization_aggregate(db)

    licenses = _get_license_utilization(db)

    if aggregate is None:

        return DashboardOverview(
            period_code=_PERIOD_CODE,
            license_utilization=licenses,
            data_available=bool(licenses),
            source_limitations=list(
                _SOURCE_LIMITATIONS
            ),
        )

    refresh_date = aggregate.report_refresh_date

    return DashboardOverview(
        period_start=_period_start(refresh_date),
        period_end=refresh_date,
        period_code=_PERIOD_CODE,
        report_refresh_date=refresh_date,
        headcount=None,
        reported_users=aggregate.reported_users,
        active_users=aggregate.active_users,
        total_prompts=aggregate.prompts_all_apps,
        total_meetings=None,
        prompts_chat_work=aggregate.prompts_chat_work,
        prompts_chat_web=aggregate.prompts_chat_web,
        total_active_days=aggregate.total_active_days,
        app_active_users=aggregate.app_active_users,

        # Summary counts remain unavailable until population
        # compatibility and combined disclosure validation
        # are implemented and approved.
        summary_app_active_users={},

        observed_app_active_users=(
            aggregate.observed_app_active_users or {}
            if (
                settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
                and settings.PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED
            )
            else {}
        ),
        license_utilization=licenses,
        data_available=True,
        source_limitations=list(
            _SOURCE_LIMITATIONS
        ),
    )


# ============================================================
# HISTORICAL COPILOT TREND
# ============================================================

def _get_historical_copilot_trend(
    db: Session,
) -> CopilotHistoricalTrend:

    limitations = list(_HISTORICAL_SOURCE_LIMITATIONS)

    def unavailable(reason: str) -> CopilotHistoricalTrend:
        return CopilotHistoricalTrend(
            period_code=_PERIOD_CODE,
            data_available=False,
            prompts_data_available=False,
            engagement_intensity_available=False,
            observations=[],
            source_limitations=[*limitations, reason],
        )

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_RETENTION_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):
        return unavailable(
            "Historical Copilot data release is not yet approved."
        )

    prompt_release_controls = (
        settings.PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED,
    )

    prompts_release_approved = all(
        control is True
        for control in prompt_release_controls
    )

    independent_prompts_approved = (
        prompts_release_approved
        and settings.PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED
        is True
    )

    columns = [
        CopilotUsageTrend.report_date,
        CopilotUsageTrend.report_refresh_date,
        CopilotUsageTrend.enabled_users,
        CopilotUsageTrend.active_users,
    ]

    # Retrieve historical prompts only when
    # metric-specific release is approved.
    if prompts_release_approved:
        columns.append(
            CopilotUsageTrend.prompts_submitted
        )

    rows = db.execute(
        select(*columns)
        .where(
            CopilotUsageTrend.period_code == _PERIOD_CODE,
        )
        .order_by(CopilotUsageTrend.report_date)
        .limit(_PERIOD_DAYS + 1)
    ).all()

    if len(rows) != _PERIOD_DAYS:
        return unavailable(
            "A complete historical snapshot is unavailable."
        )

    refresh_dates = {
        row.report_refresh_date for row in rows
    }

    if len(refresh_dates) != 1:
        return unavailable(
            "Historical snapshot dates are inconsistent."
        )

    refresh_date = next(iter(refresh_dates))

    period_start = rows[0].report_date
    period_end = rows[-1].report_date

    if (
        refresh_date > _today()
        or period_end > refresh_date
        or period_start > period_end
    ):
        return unavailable(
            "Historical reporting dates are invalid."
        )

    minimum = _minimum_group_size()

    max_integer = 2_147_483_647
    max_big_integer = 9_223_372_036_854_775_807

    observations = []

    for index, row in enumerate(rows):

        expected_date = (
            period_start + timedelta(days=index)
        )

        if row.report_date != expected_date:
            return unavailable(
                "Historical reporting dates are inconsistent."
            )

        active = row.active_users
        enabled = row.enabled_users

        exact_counts_approved = (
            settings.PRIVACY_HISTORICAL_EXACT_COUNTS_APPROVED
            is True
        )

        # Numeric integrity validation always applies.
        valid_population = (
            type(active) is int
            and type(enabled) is int
            and 0 <= enabled <= max_integer
            and 0 <= active <= enabled
        )

        # Preserve the default population privacy policy.
        protected_population = (
            valid_population
            and enabled >= minimum
            and not (0 < active < minimum)
            and not (0 < enabled - active < minimum)
        )

        if not valid_population:
            active = None

        elif not exact_counts_approved and not protected_population:
            active = None

        adoption_rate = None

        if (
            active is not None
            and type(enabled) is int
            and 0 < enabled <= max_integer
            and 0 <= active <= enabled
        ):
            adoption_rate = round(
                (active / enabled) * 100,
                1,
            )

        prompts_submitted = None
        engagement_intensity = None

        population_eligible = (
            protected_population
            and active is not None
            and active >= minimum
        )

        if (
            prompts_release_approved
            and (
                population_eligible
                or independent_prompts_approved
            )
        ):

            raw_prompts = row.prompts_submitted

            if (
                type(raw_prompts) is int
                and 0 <= raw_prompts <= max_big_integer
            ):
                prompts_submitted = raw_prompts

                if (
                    active is not None
                    and active > 0
                    and (
                        population_eligible
                        or (
                            exact_counts_approved
                            and independent_prompts_approved
                        )
                    )
                ):
                    engagement_intensity = round(
                        prompts_submitted / active,
                        2,
                    )

        observations.append(
            CopilotHistoricalObservation(
                report_date=row.report_date,
                active_users=active,
                adoption_rate=adoption_rate,
                prompts_submitted=prompts_submitted,
                engagement_intensity=engagement_intensity,
            )
        )

    active_data_available = any(
        item.active_users is not None
        for item in observations
    )

    prompts_data_available = any(
        item.prompts_submitted is not None
        for item in observations
    )

    engagement_intensity_available = any(
        item.engagement_intensity is not None
        for item in observations
    )

    # Historical prompt observations may remain
    # available independently of active-user data.
    if not (
        active_data_available
        or prompts_data_available
    ):
        return unavailable(
            "No releasable historical observations are available."
        )

    if not prompts_release_approved:

        limitations.append(
            "Historical prompt and engagement intensity "
            "release is not yet approved."
        )

    else:

        limitations.extend([
            (
                "Historical prompts are Microsoft Graph "
                "organization-level aggregate counts."
            ),
            (
                "Engagement intensity represents prompts "
                "submitted per active user for the "
                "same reporting interval."
            ),
            (
                "Individual contributor dominance cannot "
                "be independently verified from the "
                "historical aggregate report."
            ),
            (
                "Historical engagement intensity values "
                "must not be interpreted as individual "
                "employee productivity measurements."
            ),
        ])

        if independent_prompts_approved:

            limitations.append(
                "Organization-level historical prompt totals "
                "may be released independently of suppressed "
                "active-user counts under an approved "
                "privacy exception."
            )

            limitations.append(
                "Small-group aggregate prompt totals may "
                "carry indirect identification risks."
            )

        if not prompts_data_available:
            limitations.append(
                "No releasable historical prompt "
                "observations are available."
            )

        if not engagement_intensity_available:
            limitations.append(
                "Historical engagement intensity "
                "is unavailable."
            )

    if not active_data_available:

        limitations.append(
            "Historical active-user observations "
            "are unavailable or privacy-suppressed."
        )

    return CopilotHistoricalTrend(
        period_code=_PERIOD_CODE,
        report_refresh_date=refresh_date,
        period_start=period_start,
        period_end=period_end,
        data_available=True,
        prompts_data_available=prompts_data_available,
        engagement_intensity_available=(
            engagement_intensity_available
        ),
        observations=observations,
        source_limitations=limitations,
    )

# ============================================================
# DASHBOARD TRENDS
# ============================================================

def get_dashboard_trends(
    db: Session,
) -> DashboardTrends:

    historical_trend = (
        _get_historical_copilot_trend(db)
    )

    aggregate = _latest_organization_aggregate(db)

    if aggregate is None:

        return DashboardTrends(
            historical_copilot_trend=historical_trend,
            source_limitations=list(
                _SOURCE_LIMITATIONS
            ),
        )

    refresh_date = aggregate.report_refresh_date

    return DashboardTrends(
        period_start=_period_start(refresh_date),
        period_end=refresh_date,
        daily_prompts=[],
        copilot_d90=CopilotPeriodSummary(
            report_refresh_date=refresh_date,
            period_code=_PERIOD_CODE,
            reported_users=aggregate.reported_users,
            prompts=aggregate.prompts_all_apps,
            active_users=aggregate.active_users,
            total_active_days=aggregate.total_active_days,
        ),
        historical_copilot_trend=historical_trend,
        source_limitations=list(
            _SOURCE_LIMITATIONS
        ),
    )


# ============================================================
# DEPARTMENT USAGE
# ============================================================

def get_department_breakdown(
    db: Session,
) -> DepartmentBreakdown:

    organization = _latest_organization_aggregate(db)

    if organization is None:

        return DepartmentBreakdown(
            departments=[],
            source_limitations=list(
                _SOURCE_LIMITATIONS
            ),
        )

    rows = db.execute(
        select(
            Department.name.label("department"),
            CopilotUsageAggregate.reported_users,
            CopilotUsageAggregate.active_users,
            CopilotUsageAggregate.prompts_all_apps,
            CopilotUsageAggregate.total_active_days,
        )
        .join(
            Department,
            Department.id == cast(
                CopilotUsageAggregate.scope_key,
                Integer,
            ),
        )
        .where(
            CopilotUsageAggregate.scope == "department",
            CopilotUsageAggregate.period_code == _PERIOD_CODE,
            CopilotUsageAggregate.report_refresh_date
            == organization.report_refresh_date,
        )
        .order_by(Department.name)
    ).all()

    minimum = _minimum_group_size()

    eligible_rows = [
        row
        for row in rows
        if (
            row.reported_users is not None
            and row.reported_users >= minimum
        )
    ]

    published_population = sum(
        row.reported_users
        for row in eligible_rows
    )

    residual_population = (
        organization.reported_users - published_population
    )

    if (
        residual_population < 0
        or 0 < residual_population < minimum
    ):

        eligible_rows = []

    departments = []

    for row in eligible_rows:

        departments.append(
            DepartmentUsage(
                department=row.department,
                headcount=None,
                reported_users=row.reported_users,
                daily_active_users=None,
                daily_prompts=None,
                copilot_active_users=row.active_users,
                copilot_prompts=row.prompts_all_apps,
                total_prompts=row.prompts_all_apps,
                total_active_days=row.total_active_days,
            )
        )

    limitations = list(_SOURCE_LIMITATIONS)

    if len(eligible_rows) != len(rows):
        limitations.append(
            "Some department groups are suppressed "
            "under the minimum group-size or "
            "complementary privacy policy."
        )

    return DepartmentBreakdown(
        period_start=_period_start(
            organization.report_refresh_date
        ),
        period_end=organization.report_refresh_date,
        report_refresh_date=organization.report_refresh_date,
        departments=departments,
        source_limitations=limitations,
    )


# ============================================================
# DEPARTMENT LICENSE ANALYTICS
# ============================================================


def get_department_adoption_detail(
    db: Session,
) -> DepartmentBreakdown:

    from app.models import DepartmentAdoptionDetail

    limitations = [
        "Department adoption is based on Microsoft Graph "
        "D90 Copilot usage reports.",
        "Adoption represents active Copilot users divided "
        "by reported Copilot users within each department.",
        "Reported users do not represent total department "
        "headcount or current assigned license seats.",
        "Detailed department adoption is restricted to "
        "authorized analytics administrators.",
        "Small activity counts may carry indirect "
        "identification risks.",
        "Department classification uses directory "
        "membership observed during synchronization.",
        "Department prompt totals and application-level "
        "activity are excluded from this report.",
    ]

    def unavailable(
        reason: str,
    ) -> DepartmentBreakdown:

        return DepartmentBreakdown(
            departments=[],
            source_limitations=[
                *limitations,
                reason,
            ],
        )

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED,
        settings.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED,
        settings.PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):

        return unavailable(
            "Detailed department adoption release "
            "is not approved."
        )

    organization = _latest_organization_aggregate(db)

    if organization is None:

        return unavailable(
            "Organization Copilot reporting snapshot "
            "is unavailable."
        )

    refresh_date = organization.report_refresh_date

    minimum = _minimum_group_size()

    max_integer = 2_147_483_647

    organization_population = organization.reported_users

    organization_active = organization.active_users

    if (
        type(organization_population) is not int
        or type(organization_active) is not int
        or not minimum <= organization_population <= max_integer
        or not 0 <= organization_active <= organization_population
    ):

        return unavailable(
            "Organization activity counts are unavailable "
            "or invalid."
        )

    rows = db.execute(
        select(
            Department.id.label("department_id"),
            Department.name.label("department"),
            DepartmentAdoptionDetail.reported_users,
            DepartmentAdoptionDetail.active_users,
        )
        .join(
            DepartmentAdoptionDetail,
            DepartmentAdoptionDetail.department_id
            == Department.id,
        )
        .where(
            DepartmentAdoptionDetail.period_code
            == _PERIOD_CODE,
            DepartmentAdoptionDetail.report_refresh_date
            == refresh_date,
        )
        .order_by(Department.name)
    ).all()

    if not rows:

        return unavailable(
            "No detailed department adoption records "
            "are available for the latest D90 snapshot."
        )

    departments = []

    seen_department_ids = set()

    seen_department_names = set()

    published_population = 0

    published_active = 0

    for row in rows:

        department_id = row.department_id

        department_name = row.department

        reported_users = row.reported_users

        active_users = row.active_users

        if (
            type(department_id) is not int
            or department_id <= 0
            or not isinstance(department_name, str)
            or not department_name.strip()
            or type(reported_users) is not int
            or type(active_users) is not int
            or not minimum <= reported_users <= max_integer
            or not 0 <= active_users <= reported_users
        ):

            return unavailable(
                "Detailed department adoption contains "
                "invalid aggregate records."
            )

        normalized_name = " ".join(
            department_name.split()
        ).casefold()

        if (
            department_id in seen_department_ids
            or normalized_name in seen_department_names
        ):

            return unavailable(
                "Duplicate department adoption "
                "records were detected."
            )

        seen_department_ids.add(department_id)

        seen_department_names.add(normalized_name)

        published_population += reported_users

        published_active += active_users

        departments.append(
            DepartmentUsage(
                department=department_name,
                headcount=None,
                reported_users=reported_users,
                daily_active_users=None,
                daily_prompts=None,
                copilot_active_users=active_users,
                copilot_prompts=None,
                total_prompts=None,
                total_active_days=None,
            )
        )

    residual_population = (
        organization_population
        - published_population
    )

    residual_active = (
        organization_active
        - published_active
    )

    residual_inactive = (
        residual_population
        - residual_active
    )

    if (
        residual_population < 0
        or residual_active < 0
        or residual_inactive < 0
    ):

        return unavailable(
            "Department adoption aggregates are "
            "inconsistent with organization totals."
        )

    if (
        0 < residual_population < minimum
        or 0 < residual_active < minimum
        or 0 < residual_inactive < minimum
    ):

        return unavailable(
            "Department adoption is suppressed "
            "to protect residual groups."
        )

    return DepartmentBreakdown(
        period_start=_period_start(refresh_date),
        period_end=refresh_date,
        report_refresh_date=refresh_date,
        departments=departments,
        source_limitations=limitations,
    )


# ============================================================
# DEPARTMENT LICENSE ANALYTICS
# ============================================================

def get_department_license_breakdown(
    db: Session,
) -> DepartmentLicenseBreakdown:

    snapshot_date = _latest_inventory_date(db)

    if snapshot_date is None:

        return DepartmentLicenseBreakdown(
            departments=[],
            source_limitations=list(
                _SOURCE_LIMITATIONS
            ),
        )

    rows = db.execute(
        select(
            Department.id.label("department_id"),
            Department.name.label("department"),
            Tool.id.label("tool_id"),
            Tool.name.label("tool_name"),
            Tool.product_category,
            LicenseInventory.snapshot_date,
            DepartmentLicenseAggregate.directory_users,
            DepartmentLicenseAggregate.assigned_seats,
        )
        .join(
            DepartmentLicenseAggregate,
            DepartmentLicenseAggregate.department_id
            == Department.id,
        )
        .join(
            Tool,
            Tool.id == DepartmentLicenseAggregate.tool_id,
        )
        .join(
            LicenseInventory,
            (
                LicenseInventory.tool_id == Tool.id
            )
            & (
                LicenseInventory.snapshot_date
                == DepartmentLicenseAggregate.snapshot_date
            ),
        )
        .where(
            DepartmentLicenseAggregate.snapshot_date
            == snapshot_date,
            LicenseInventory.snapshot_date == snapshot_date,
            DepartmentLicenseAggregate.directory_users
            >= _minimum_group_size(),
            Tool.product_category.in_(
                _SUPPORTED_CATEGORIES
            ),
            Tool.graph_sku_id.is_not(None),
            Tool.is_active.is_(True),
        )
        .order_by(
            Department.name,
            Tool.name,
        )
    ).all()

    departments = []

    for row in rows:

        denominator = row.directory_users

        assignment_percent = _percentage(
            row.assigned_seats,
            denominator,
        )

        departments.append(
            DepartmentLicenseUsage(
                department_id=row.department_id,
                department=row.department,
                tool_id=row.tool_id,
                tool_name=row.tool_name,
                product_category=row.product_category,
                snapshot_date=row.snapshot_date,
                directory_users=denominator,
                assigned_seats=row.assigned_seats,
                assignment_percent=assignment_percent,
            )
        )

    limitations = list(_SOURCE_LIMITATIONS)

    if not departments:
        limitations.append(
            "Department license groups are unavailable "
            "or suppressed under the privacy policy."
        )

    return DepartmentLicenseBreakdown(
        departments=departments,
        source_limitations=limitations,
    )

# ============================================================
# DETAILED DEPARTMENT LICENSE INVENTORY
# ============================================================

def get_department_license_detail(
    db: Session,
) -> DepartmentLicenseBreakdown:

    from app.models import DepartmentLicenseDetail

    limitations = [
        "Department license inventory is based on "
        "Microsoft Graph directory assignments.",
        "Assigned license seats do not represent "
        "active employee usage.",
        "Detailed inventory is restricted to "
        "authorized analytics administrators.",
        "Small department counts may carry "
        "indirect identification risks.",
    ]

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED,
        settings.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED,
        settings.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):

        return DepartmentLicenseBreakdown(
            departments=[],
            source_limitations=[
                *limitations,
                "Detailed department license release "
                "is not approved.",
            ],
        )

    snapshot_date = _latest_inventory_date(db)

    if snapshot_date is None:

        return DepartmentLicenseBreakdown(
            departments=[],
            source_limitations=[
                *limitations,
                "License inventory snapshot is unavailable.",
            ],
        )

    rows = db.execute(
        select(
            Department.id.label("department_id"),
            Department.name.label("department"),
            Tool.id.label("tool_id"),
            Tool.name.label("tool_name"),
            Tool.product_category,
            DepartmentLicenseDetail.snapshot_date,
            DepartmentLicenseDetail.directory_users,
            DepartmentLicenseDetail.assigned_seats,
        )
        .join(
            DepartmentLicenseDetail,
            DepartmentLicenseDetail.department_id
            == Department.id,
        )
        .join(
            Tool,
            Tool.id == DepartmentLicenseDetail.tool_id,
        )
        .join(
            LicenseInventory,
            (
                LicenseInventory.tool_id == Tool.id
            )
            & (
                LicenseInventory.snapshot_date
                == DepartmentLicenseDetail.snapshot_date
            ),
        )
        .where(
            DepartmentLicenseDetail.snapshot_date
            == snapshot_date,
            LicenseInventory.snapshot_date
            == snapshot_date,
            DepartmentLicenseDetail.directory_users > 0,
            Tool.product_category.in_(
                _SUPPORTED_CATEGORIES
            ),
            Tool.graph_sku_id.is_not(None),
            Tool.is_active.is_(True),
        )
        .order_by(
            Department.name,
            Tool.name,
        )
    ).all()

    departments = []

    for row in rows:

        denominator = row.directory_users
        assigned_seats = row.assigned_seats

        if (
            type(denominator) is not int
            or type(assigned_seats) is not int
            or denominator <= 0
            or assigned_seats < 0
            or assigned_seats > denominator
        ):

            return DepartmentLicenseBreakdown(
                departments=[],
                source_limitations=[
                    *limitations,
                    "Detailed inventory contains "
                    "invalid aggregate records.",
                ],
            )

        departments.append(
            DepartmentLicenseUsage(
                department_id=row.department_id,
                department=row.department,
                tool_id=row.tool_id,
                tool_name=row.tool_name,
                product_category=row.product_category,
                snapshot_date=row.snapshot_date,
                directory_users=denominator,
                assigned_seats=assigned_seats,
                assignment_percent=_percentage(
                    assigned_seats,
                    denominator,
                ),
            )
        )

    if not departments:

        limitations.append(
            "Detailed department license inventory "
            "is not available for the latest snapshot."
        )

    return DepartmentLicenseBreakdown(
        departments=departments,
        source_limitations=limitations,
    )

# ============================================================
# TOP USERS - PRIVACY RESTRICTED
# ============================================================

def get_dashboard_top_users(
    db: Session,
    limit: int = 10,
) -> DashboardTopUsers:
    """
    Preserve the existing response contract without
    retrieving individual employee usage information.

    Individual usage rankings are outside the current
    aggregate analytics release scope.
    """

    limit = max(
        1,
        min(limit, 50),
    )

    return DashboardTopUsers(
        period_code=_PERIOD_CODE,
        report_refresh_date=None,
        limit=limit,
        users=[],
        source_limitations=[
            *_SOURCE_LIMITATIONS,
            _TOP_USERS_LIMITATION,
        ],
    )
