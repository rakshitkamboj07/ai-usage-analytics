
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import Integer, cast, func, select
from sqlalchemy.orm import Session

from app.core.config import settings

from app.models import (
    CopilotUsageAggregate,
    CopilotUsagePeriod,
    Department,
    DepartmentLicenseAggregate,
    LicenseInventory,
    Tool,
    User,
)

from app.schemas.dashboard import (
    CopilotPeriodSummary,
    DashboardOverview,
    DashboardTrends,
    DepartmentBreakdown,
    DepartmentUsage,
    DepartmentLicenseUsage,
    DepartmentLicenseBreakdown,
    LicenseUtilization,
    DashboardTopUser,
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


def _usage_priority(
    prompts: int,
) -> str:

    if prompts >= 200:
        return "High"

    if prompts >= 100:
        return "Medium"

    return "Low"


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
        license_utilization=licenses,
        data_available=True,
        source_limitations=list(
            _SOURCE_LIMITATIONS
        ),
    )


# ============================================================
# DASHBOARD TRENDS
# ============================================================

def get_dashboard_trends(
    db: Session,
) -> DashboardTrends:

    aggregate = _latest_organization_aggregate(db)

    if aggregate is None:

        return DashboardTrends(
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

    # Publish only eligible department groups.
    eligible_rows = [
        row
        for row in rows
        if (
            row.reported_users is not None
            and row.reported_users >= minimum
        )
    ]

    # Complementary suppression:
    # Do not expose departments if subtraction from
    # the organization total would reveal a small residual.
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
# TOP USERS
# ============================================================

def get_dashboard_top_users(
    db: Session,
    limit: int = 10,
) -> DashboardTopUsers:

    limit = max(
        1,
        min(limit, 50),
    )

    organization = _latest_organization_aggregate(db)

    if organization is None:

        return DashboardTopUsers(
            period_code=_PERIOD_CODE,
            report_refresh_date=None,
            limit=limit,
            users=[],
            source_limitations=list(
                _SOURCE_LIMITATIONS
            ),
        )

    rows = db.execute(
        select(
            User.display_name,
            User.department,
            CopilotUsagePeriod.prompts_all_apps,
            CopilotUsagePeriod.prompts_chat_work,
            CopilotUsagePeriod.prompts_chat_web,
            CopilotUsagePeriod.active_days,
        )
        .join(
            CopilotUsagePeriod,
            CopilotUsagePeriod.user_id == User.id,
        )
        .where(
            CopilotUsagePeriod.period_code == _PERIOD_CODE,
            CopilotUsagePeriod.report_refresh_date
            == organization.report_refresh_date,
            CopilotUsagePeriod.prompts_all_apps.is_not(None),
            CopilotUsagePeriod.prompts_chat_work.is_not(None),
            CopilotUsagePeriod.prompts_chat_web.is_not(None),
            CopilotUsagePeriod.active_days.is_not(None),
        )
        .order_by(
            CopilotUsagePeriod.prompts_all_apps.desc(),
            User.display_name.asc(),
        )
        .limit(limit)
    ).all()

    users = []

    for rank, row in enumerate(rows, start=1):

        prompts = row.prompts_all_apps

        users.append(
            DashboardTopUser(
                rank=rank,
                display_name=row.display_name,
                department=row.department or "Unassigned",
                total_prompts=prompts,
                prompts_chat_work=row.prompts_chat_work,
                prompts_chat_web=row.prompts_chat_web,
                active_days=row.active_days,
                priority=_usage_priority(prompts),
            )
        )

    return DashboardTopUsers(
        period_code=_PERIOD_CODE,
        report_refresh_date=organization.report_refresh_date,
        limit=limit,
        users=users,
        source_limitations=list(
            _SOURCE_LIMITATIONS
        ),
    )
