import logging
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import delete, func, or_, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.config import settings

from app.services.application_summary import (
    validate_application_summary,
)

from app.services.application_activity import (
    calculate_observed_application_users,
)

from app.integrations.microsoft_graph_client import (
    MicrosoftGraphClient,
)

from app.models import (
    CopilotUsageAggregate,
    Department,
    DepartmentLicenseAggregate,
    LicenseInventory,
    Tool,
)


logger = logging.getLogger(__name__)


_SUPPORTED_PERIODS = {
    "D7": 7,
    "D90": 90,
    "D180": 180,
}


_MIN_GROUP_SIZE = settings.PRIVACY_MIN_GROUP_SIZE

if _MIN_GROUP_SIZE < 10:
    raise ValueError(
        "Privacy minimum group size must be at least 10."
    )


_SKU_CATEGORY_MAP = {
    "MICROSOFT_365_COPILOT": "paid_copilot",
    "MICROSOFT_TEAMS_PREMIUM": "teams_premium",
    "TEAMS_PREMIUM_(FOR_DEPARTMENTS)": "teams_premium",
}


_METRIC_COLUMNS = {
    "prompts_all_apps":
        "Prompts submitted for All Apps",
    "prompts_chat_work":
        "Prompts submitted for Copilot Chat (work)",
    "prompts_chat_web":
        "Prompts submitted for Copilot Chat (web)",
    "total_active_days":
        "Active Usage Days for All Apps",
}


_APP_ACTIVITY_COLUMNS = {
    "copilot_chat":
        "Copilot Chat Last Activity Date",
    "copilot_chat_work":
        "Copilot Chat Work Last Activity Date",
    "copilot_chat_web":
        "Copilot Chat Web Last Activity Date",
    "microsoft_365_app":
        "Microsoft 365 App Last Activity Date",
    "microsoft_teams_copilot":
        "Microsoft Teams Copilot Last Activity Date",
    "word_copilot":
        "Word Copilot Last Activity Date",
    "excel_copilot":
        "Excel Copilot Last Activity Date",
    "powerpoint_copilot":
        "PowerPoint Copilot Last Activity Date",
    "outlook_copilot":
        "Outlook Copilot Last Activity Date",
    "onenote_copilot":
        "OneNote Copilot Last Activity Date",
    "loop_copilot":
        "Loop Copilot Last Activity Date",
    "edge_copilot":
        "Edge Last Activity Date",
}


class GraphSyncError(ValueError):
    """Microsoft Graph synchronization validation failure."""


@dataclass(frozen=True)
class GraphSyncResult:

    period_code: str
    directory_users: int
    subscribed_skus: int
    copilot_usage_rows: int
    teams_activity_rows: int
    organization_aggregates: int
    department_aggregates: int
    department_license_aggregates: int
    unmatched_report_rows: int


def sync_microsoft_graph(
    db: Session,
    client: MicrosoftGraphClient,
    period_code: str = "D90",
) -> GraphSyncResult:

    if period_code not in _SUPPORTED_PERIODS:

        raise GraphSyncError(
            "Unsupported Microsoft Graph report period."
        )

    logger.info(
        "Retrieving Microsoft Graph data for %s.",
        period_code,
    )

    directory_users = client.get_users()

    subscribed_skus = client.get_subscribed_skus()

    copilot_rows = client.get_copilot_usage_report(
        period_code
    )

    _validate_unique(
        directory_users,
        "id",
        "directory users",
    )

    _validate_unique(
        directory_users,
        "userPrincipalName",
        "directory users",
    )

    _validate_unique(
        subscribed_skus,
        "skuId",
        "subscribed SKUs",
    )

    _validate_unique(
        copilot_rows,
        "User Principal Name",
        "Copilot report",
    )

    if not directory_users:

        raise GraphSyncError(
            "Directory response is empty."
        )

    if not subscribed_skus:

        raise GraphSyncError(
            "License inventory response is empty."
        )

    if not copilot_rows:

        raise GraphSyncError(
            "Copilot report is empty."
        )

    refresh_date = _validate_report(
        copilot_rows,
        period_code,
    )

    summary_persistence_approved = all(
        flag is True
        for flag in (
            settings.GRAPH_SYNC_LIVE_ENABLED,
            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
            settings.PRIVACY_SUMMARY_APPLICATION_POLICY_APPROVED,
            settings.PRIVACY_SUMMARY_APPLICATION_PERSISTENCE_APPROVED,
        )
    )

    summary_rows = None

    # Summary retrieval remains disabled until the
    # population and combined disclosure policy is finalized.


    directory_by_upn = {
        _required_string(
            user,
            "userPrincipalName",
        ).casefold(): user
        for user in directory_users
    }

    department_rows = defaultdict(list)

    unmatched_report_rows = 0

    unclassified_rows = 0

    # Directory identifiers are used temporarily
    # in memory for aggregate classification.
    # Individual employee records are not persisted.

    for row in copilot_rows:

        upn = _required_string(
            row,
            "User Principal Name",
        ).casefold()

        user = directory_by_upn.get(upn)

        if user is None:

            unmatched_report_rows += 1

            unclassified_rows += 1

            continue

        department = _department_name(
            user.get("department")
        )

        if department is None:

            unclassified_rows += 1

            continue

        department_rows[department].append(row)

    snapshot_date = datetime.now(
        timezone.utc
    ).date()

    organization_count = 0

    department_count = 0

    department_license_count = 0

    # All aggregate database changes remain atomic.
    # The synchronization coordinator controls the
    # enclosing live commit or dry-run rollback.

    with db.begin():

        tools_by_sku = _sync_skus(
            db,
            subscribed_skus,
            snapshot_date,
        )

        department_license_count = (
            _sync_department_licenses(
                db,
                directory_users,
                tools_by_sku,
                snapshot_date,
            )
        )

        # Retain only the latest eligible observed D90 snapshot.
        from sqlalchemy import update, null, select, func

        observed_release_approved = (
            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
            and settings.PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED
        )

        if not observed_release_approved:

            db.execute(
                update(CopilotUsageAggregate)
                .where(
                    CopilotUsageAggregate.observed_app_active_users
                    .is_not(None)
                )
                .values(observed_app_active_users=null())
            )

        elif period_code == "D90":

            latest_refresh = db.scalar(
                select(
                    func.max(
                        CopilotUsageAggregate.report_refresh_date
                    )
                ).where(
                    CopilotUsageAggregate.scope == "organization",
                    CopilotUsageAggregate.period_code == "D90",
                )
            )

            if (
                latest_refresh is not None
                and refresh_date < latest_refresh
            ):
                raise GraphSyncError(
                    "Older D90 report cannot replace the latest snapshot."
                )

            db.execute(
                update(CopilotUsageAggregate)
                .where(
                    CopilotUsageAggregate.observed_app_active_users
                    .is_not(None),
                    ~(
                        (CopilotUsageAggregate.scope == "organization")
                        & (CopilotUsageAggregate.scope_key == "organization")
                        & (CopilotUsageAggregate.period_code == "D90")
                        & (CopilotUsageAggregate.report_refresh_date == refresh_date)
                    ),
                )
                .values(observed_app_active_users=null())
            )


        # Summary application retention.
        # Clear restricted summary data when persistence
        # approval is disabled.

        if not summary_persistence_approved:

            db.execute(
                update(CopilotUsageAggregate)
                .where(
                    CopilotUsageAggregate.summary_app_active_users
                    .is_not(None)
                )
                .values(summary_app_active_users=null())
            )

        elif period_code == "D90":

            latest_summary_refresh = db.scalar(
                select(
                    func.max(
                        CopilotUsageAggregate.report_refresh_date
                    )
                ).where(
                    CopilotUsageAggregate.scope == "organization",
                    CopilotUsageAggregate.period_code == "D90",
                )
            )

            if (
                latest_summary_refresh is not None
                and refresh_date < latest_summary_refresh
            ):
                raise GraphSyncError(
                    "Older D90 summary cannot replace "
                    "the latest snapshot."
                )

            db.execute(
                update(CopilotUsageAggregate)
                .where(
                    CopilotUsageAggregate.summary_app_active_users
                    .is_not(None)
                )
                .values(summary_app_active_users=null())
            )

        if len(copilot_rows) >= _MIN_GROUP_SIZE:

            _save_copilot_aggregate(
                db=db,
                scope="organization",
                scope_key="organization",
                rows=copilot_rows,
                period_code=period_code,
                refresh_date=refresh_date,
                summary_rows=summary_rows,
            )

            organization_count = 1

        else:

            db.execute(
                delete(CopilotUsageAggregate).where(
                    CopilotUsageAggregate.scope
                    == "organization",
                    CopilotUsageAggregate.period_code
                    == period_code,
                    CopilotUsageAggregate.report_refresh_date
                    == refresh_date,
                )
            )

        eligible_groups = {
            department: rows
            for department, rows
            in department_rows.items()
            if len(rows) >= _MIN_GROUP_SIZE
        }

        suppressed_count = (
            unclassified_rows
            + sum(
                len(rows)
                for rows in department_rows.values()
                if len(rows) < _MIN_GROUP_SIZE
            )
        )

        # Complementary suppression prevents a small
        # residual group from being directly inferred
        # by subtraction from organization totals.

        if 0 < suppressed_count < _MIN_GROUP_SIZE:

            eligible_groups = {}

            logger.warning(
                "Department usage aggregates suppressed "
                "to protect small residual groups."
            )

        eligible_scope_keys = []

        for department, rows in eligible_groups.items():

            department_record = _get_department(
                db,
                department,
            )

            eligible_scope_keys.append(str(department_record.id))

            _save_copilot_aggregate(
                db=db,
                scope="department",
                scope_key=str(department_record.id),
                rows=rows,
                period_code=period_code,
                refresh_date=refresh_date,
            )

            department_count += 1

        # Remove groups no longer eligible, including privacy-suppressed groups.
        stale_departments = delete(CopilotUsageAggregate).where(
            CopilotUsageAggregate.scope == "department",
            CopilotUsageAggregate.period_code == period_code,
            CopilotUsageAggregate.report_refresh_date == refresh_date,
        )
        if eligible_scope_keys:
            stale_departments = stale_departments.where(
                CopilotUsageAggregate.scope_key.not_in(eligible_scope_keys)
            )
        db.execute(stale_departments)

        _sync_department_adoption_detail(
            db=db,
            department_rows=eligible_groups,
            organization_rows=copilot_rows,
            period_code=period_code,
            refresh_date=refresh_date,
        )

    logger.info(
        "Microsoft Graph aggregate synchronization "
        "completed."
    )

    return GraphSyncResult(
        period_code=period_code,
        directory_users=len(directory_users),
        subscribed_skus=len(subscribed_skus),
        copilot_usage_rows=len(copilot_rows),
        teams_activity_rows=0,
        organization_aggregates=organization_count,
        department_aggregates=department_count,
        department_license_aggregates=(
            department_license_count
        ),
        unmatched_report_rows=unmatched_report_rows,
    )




def _sync_department_adoption_detail(
    db: Session,
    department_rows: dict[str, list[dict[str, Any]]],
    organization_rows: list[dict[str, Any]],
    period_code: str,
    refresh_date: date,
) -> None:

    from app.models import DepartmentAdoptionDetail

    persistence_approved = all(
        flag is True
        for flag in (
            settings.GRAPH_SYNC_LIVE_ENABLED,
            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
            settings.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED,
            settings.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED,
        )
    )

    # Remove restricted data when persistence
    # approval is no longer enabled.

    if not persistence_approved:

        db.execute(
            delete(DepartmentAdoptionDetail)
        )

        return

    # Detailed adoption is restricted to D90.

    if period_code != "D90":
        return

    minimum_group_size = max(
        10,
        settings.PRIVACY_MIN_GROUP_SIZE,
    )

    if refresh_date > datetime.now(timezone.utc).date():
        raise GraphSyncError(
            "Invalid department adoption refresh date."
        )

    latest_refresh = db.scalar(
        select(
            func.max(
                DepartmentAdoptionDetail.report_refresh_date
            )
        )
    )

    if (
        latest_refresh is not None
        and refresh_date < latest_refresh
    ):
        raise GraphSyncError(
            "Older department adoption report cannot "
            "replace the latest snapshot."
        )

    column = "Active Usage Days for All Apps"

    def calculate_active_users(
        rows: list[dict[str, Any]],
    ) -> int | None:

        values = [
            _optional_integer(
                row.get(column),
                column,
            )
            for row in rows
        ]

        if any(
            value is not None and value > 90
            for value in values
        ):
            raise GraphSyncError(
                "Invalid department adoption activity days."
            )

        if any(value is None for value in values):
            return None

        return sum(
            value is not None and value > 0
            for value in values
        )

    organization_active = calculate_active_users(
        organization_rows
    )

    eligible_records = []

    for department, rows in department_rows.items():

        reported_users = len(rows)

        if reported_users < minimum_group_size:
            continue

        active_users = calculate_active_users(rows)

        # Missing source values are never converted
        # into zero or estimated activity counts.

        if active_users is None:
            continue

        if not 0 <= active_users <= reported_users:
            raise GraphSyncError(
                "Invalid department adoption aggregate."
            )

        eligible_records.append(
            (
                department,
                reported_users,
                active_users,
            )
        )

    # Preserve residual-group protections when
    # combining departmental and organization totals.

    published_population = sum(
        population
        for _, population, _ in eligible_records
    )

    published_active = sum(
        active
        for _, _, active in eligible_records
    )

    residual_population = (
        len(organization_rows)
        - published_population
    )

    if residual_population < 0:
        raise GraphSyncError(
            "Invalid department adoption population."
        )

    if organization_active is None:

        eligible_records = []

    else:

        residual_active = (
            organization_active
            - published_active
        )

        residual_inactive = (
            residual_population
            - residual_active
        )

        if (
            residual_active < 0
            or residual_inactive < 0
        ):
            raise GraphSyncError(
                "Invalid department adoption residual counts."
            )

        if (
            0 < residual_population < minimum_group_size
            or 0 < residual_active < minimum_group_size
            or 0 < residual_inactive < minimum_group_size
        ):

            eligible_records = []

            logger.info(
                "Detailed department adoption suppressed "
                "to protect residual groups."
            )

    # Retain only the latest eligible D90 snapshot.
    # Preserve unchanged department observations.

    eligible_department_ids = []

    for (
        department,
        reported_users,
        active_users,
    ) in eligible_records:

        department_record = _get_department(
            db,
            department,
        )

        eligible_department_ids.append(
            department_record.id
        )

        statement = insert(
            DepartmentAdoptionDetail
        ).values(
            department_id=department_record.id,
            period_code="D90",
            report_refresh_date=refresh_date,
            reported_users=reported_users,
            active_users=active_users,
        )

        statement = statement.on_conflict_do_update(
            constraint="uq_department_adoption_detail",
            set_={
                "reported_users":
                    statement.excluded.reported_users,
                "active_users":
                    statement.excluded.active_users,
            },
            where=or_(
                DepartmentAdoptionDetail.reported_users
                .is_distinct_from(
                    statement.excluded.reported_users
                ),
                DepartmentAdoptionDetail.active_users
                .is_distinct_from(
                    statement.excluded.active_users
                ),
            ),
        )

        db.execute(statement)

    stale_records = delete(
        DepartmentAdoptionDetail
    )

    if eligible_department_ids:

        stale_records = stale_records.where(
            or_(
                DepartmentAdoptionDetail.period_code
                != "D90",

                DepartmentAdoptionDetail.report_refresh_date
                != refresh_date,

                DepartmentAdoptionDetail.department_id
                .not_in(eligible_department_ids),
            )
        )

    db.execute(stale_records)

    logger.info(
        "Restricted department adoption snapshot "
        "synchronized."
    )


def _validate_report(
    rows: list[dict[str, Any]],
    period_code: str,
) -> date:

    expected_period = _SUPPORTED_PERIODS[
        period_code
    ]

    refresh_dates = set()

    for row in rows:

        refresh_date = _parse_date(
            row.get("Report Refresh Date")
        )

        if refresh_date is None:

            raise GraphSyncError(
                "Missing report refresh date."
            )

        refresh_dates.add(refresh_date)

        report_period = _nonnegative_integer(
            row.get("Report Period"),
            "Report Period",
        )

        if report_period != expected_period:

            raise GraphSyncError(
                "Unexpected Copilot report period."
            )

        for column in _METRIC_COLUMNS.values():

            _optional_integer(
                row.get(column),
                column,
            )

        active_days = _optional_integer(
            row.get(
                "Active Usage Days for All Apps"
            ),
            "Active Usage Days for All Apps",
        )

        if (
            active_days is not None
            and active_days > expected_period
        ):

            raise GraphSyncError(
                "Active usage days exceed report period."
            )

        for column in _APP_ACTIVITY_COLUMNS.values():

            _parse_date(
                row.get(column)
            )

    if len(refresh_dates) != 1:

        raise GraphSyncError(
            "Copilot report contains inconsistent "
            "refresh dates."
        )

    return next(iter(refresh_dates))


def _protect_related_metrics(
    metrics: dict[str, int | None],
    active_users: int | None,
    app_active_users: dict[str, int | None],
) -> tuple[
    dict[str, int | None],
    dict[str, int | None],
]:

    protected_metrics = dict(metrics)

    protected_app_activity = dict(
        app_active_users
    )

    minimum_group_size = max(
        10,
        settings.PRIVACY_MIN_GROUP_SIZE,
    )

    # Suppress activity metrics when the active
    # population is unknown or below the threshold.

    if (
        active_users is None
        or active_users < minimum_group_size
    ):

        return (
            {
                field: None
                for field in protected_metrics
            },
            {
                field: None
                for field in protected_app_activity
            },
        )

    # Preserve independent contributor and
    # group-size suppression decisions.

    return (
        protected_metrics,
        protected_app_activity,
    )


def _save_copilot_aggregate(
    db: Session,
    scope: str,
    scope_key: str,
    rows: list[dict[str, Any]],
    period_code: str,
    refresh_date: date,
    summary_rows: list[dict[str, Any]] | None = None,
) -> None:

    metrics = {
        field: _sum_metric(rows, column)
        for field, column
        in _METRIC_COLUMNS.items()
    }

    active_days = [
        _optional_integer(
            row.get(
                "Active Usage Days for All Apps"
            ),
            "Active Usage Days for All Apps",
        )
        for row in rows
    ]

    active_users = (
        None
        if any(
            value is None
            for value in active_days
        )
        else sum(
            value > 0
            for value in active_days
        )
    )

    active_users = _protect_count(
        active_users,
        len(rows),
    )

    if (
        active_users is None
        or active_users < _MIN_GROUP_SIZE
    ):

        metrics = {
            field: None
            for field in metrics
        }

    period_days = _SUPPORTED_PERIODS[
        period_code
    ]

    window_start = refresh_date - timedelta(
        days=period_days - 1
    )

    app_active_users = {}

    observed_app_active_users = None

    if (
        scope == "organization"
        and period_code == "D90"
        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        and settings.PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED
    ):
        observed_app_active_users = {}

    for app_name, column in (
        _APP_ACTIVITY_COLUMNS.items()
    ):

        if any(
            column not in row
            for row in rows
        ):

            app_active_users[app_name] = None

            continue

        activity_dates = [
            _parse_date(row.get(column))
            for row in rows
        ]

        if observed_app_active_users is not None:

            try:
                observed_app_active_users[app_name] = (
                    calculate_observed_application_users(
                        activity_dates,
                        window_start=window_start,
                        window_end=refresh_date,
                        minimum_group_size=max(
                            10,
                            settings.PRIVACY_MIN_GROUP_SIZE,
                        ),
                        overall_active_users=active_users,
                    )
                )

            except ValueError:
                raise GraphSyncError(
                    "Invalid observed application aggregate."
                ) from None

        # Observed activity calculation is restricted
        # to organization-level D90 aggregates.
        # Keep incomplete live metrics suppressed
        # until the revised release policy is approved.

        if (
            scope == "organization"
            and period_code == "D90"
            and all(
                activity_date is not None
                for activity_date in activity_dates
            )
        ):

            try:

                app_active_users[app_name] = (
                    calculate_observed_application_users(
                        activity_dates,
                        window_start=window_start,
                        window_end=refresh_date,
                        minimum_group_size=max(
                            10,
                            settings.PRIVACY_MIN_GROUP_SIZE,
                        ),
                        overall_active_users=active_users,
                    )
                )

            except ValueError:

                raise GraphSyncError(
                    "Invalid application activity aggregate."
                ) from None

            continue

        # Blank activity dates are treated as
        # unavailable rather than confirmed zero.

        if any(
            activity_date is None
            for activity_date in activity_dates
        ):

            app_active_users[app_name] = None

            continue

        count = sum(
            window_start
            <= activity_date
            <= refresh_date
            for activity_date in activity_dates
        )

        app_active_users[app_name] = _protect_count(
            count,
            len(rows),
        )

    metrics, app_active_users = (
        _protect_related_metrics(
            metrics=metrics,
            active_users=active_users,
            app_active_users=app_active_users,
        )
    )

    from sqlalchemy import cast, or_, null

    values = {
        "scope": scope,
        "scope_key": scope_key,
        "period_code": period_code,
        "report_refresh_date": refresh_date,
        "reported_users": len(rows),
        "active_users": active_users,
        "app_active_users": app_active_users,
        "observed_app_active_users": observed_app_active_users,

        # Fail closed until summary population compatibility
        # and combined disclosure validation are implemented.
        "summary_app_active_users": null(),

        **metrics,
    }

    from sqlalchemy.dialects.postgresql import JSONB

    # Use SQL NULL for unavailable observed activity, consistent
    # with the existing privacy cleanup operation.
    if observed_app_active_users is None:
        values["observed_app_active_users"] = null()

    key_fields = {"scope", "scope_key", "period_code", "report_refresh_date"}
    json_fields = {
        "app_active_users",
        "observed_app_active_users",
        "summary_app_active_users",
    }

    statement = insert(CopilotUsageAggregate).values(**values)
    update_fields = {
        key: statement.excluded[key]
        for key in values if key not in key_fields
    }
    change_conditions = []
    for field, incoming in update_fields.items():
        existing = getattr(CopilotUsageAggregate, field)
        if field in json_fields:
            existing = cast(existing, JSONB)
            incoming = cast(incoming, JSONB)
        change_conditions.append(existing.is_distinct_from(incoming))

    statement = statement.on_conflict_do_update(
        constraint="uq_copilot_aggregate_scope_period",
        set_=update_fields,
        where=or_(*change_conditions),
    )
    db.execute(statement)



def _sync_skus(
    db: Session,
    graph_skus: list[dict[str, Any]],
    snapshot_date: date,
) -> dict[str, Tool]:

    from sqlalchemy import or_

    tools_by_sku = {}

    for row in graph_skus:

        sku_id = _required_string(
            row,
            "skuId",
        ).lower()

        sku_name = _required_string(
            row,
            "skuPartNumber",
        )

        category = _SKU_CATEGORY_MAP.get(
            sku_name.upper(),
            "other",
        )

        # Persist only supported license products.

        if category == "other":
            continue

        tool = db.scalar(
            select(Tool).where(
                Tool.graph_sku_id == sku_id
            )
        )

        if tool is None:

            tool = db.scalar(
                select(Tool).where(
                    Tool.name == sku_name
                )
            )

        if tool is None:

            tool = Tool(
                name=sku_name,
                vendor="Microsoft",
                product_category=category,
                graph_sku_id=sku_id,
            )

            db.add(tool)

        else:

            if tool.graph_sku_id not in (
                None,
                sku_id,
            ):

                raise GraphSyncError(
                    "Conflicting Microsoft SKU mapping."
                )

            if tool.graph_sku_id != sku_id:
                tool.graph_sku_id = sku_id

            if tool.product_category != category:
                tool.product_category = category

        prepaid_units = row.get(
            "prepaidUnits"
        )

        if not isinstance(
            prepaid_units,
            dict,
        ):

            raise GraphSyncError(
                "Missing prepaid license units."
            )

        purchased_seats = _nonnegative_integer(
            prepaid_units.get("enabled"),
            "prepaidUnits.enabled",
        )

        consumed_seats = _nonnegative_integer(
            row.get("consumedUnits"),
            "consumedUnits",
        )

        db.flush()

        statement = insert(
            LicenseInventory
        ).values(
            tool_id=tool.id,
            snapshot_date=snapshot_date,
            purchased_seats=purchased_seats,
            consumed_seats=consumed_seats,
        )

        # Insert a new daily snapshot.
        #
        # For an existing snapshot, update only
        # when validated license counts differ.
        #
        # Unchanged inventory requires no row update.

        statement = statement.on_conflict_do_update(
            constraint=(
                "uq_license_inventory_tool_snapshot_date"
            ),
            set_={
                "purchased_seats":
                    statement.excluded.purchased_seats,

                "consumed_seats":
                    statement.excluded.consumed_seats,
            },
            where=or_(
                LicenseInventory.purchased_seats
                .is_distinct_from(
                    statement.excluded.purchased_seats
                ),

                LicenseInventory.consumed_seats
                .is_distinct_from(
                    statement.excluded.consumed_seats
                ),
            ),
        )

        db.execute(statement)

        tools_by_sku[sku_id] = tool

    if not tools_by_sku:

        raise GraphSyncError(
            "No supported Copilot or Teams Premium "
            "license SKUs were found."
        )

    return tools_by_sku



def _sync_department_licenses(
    db: Session,
    directory_users: list[dict[str, Any]],
    tools_by_sku: dict[str, Tool],
    snapshot_date: date,
) -> int:

    from app.models import DepartmentLicenseDetail

    department_sizes = defaultdict(int)
    assigned_counts = defaultdict(int)
    organization_assigned = defaultdict(int)

    detailed_persistence_approved = all(
        flag is True
        for flag in (
            settings.GRAPH_SYNC_LIVE_ENABLED,
            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
            settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED,
            settings.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED,
        )
    )

    # Calculate department license assignments
    # from actual Microsoft Graph directory data.

    for user in directory_users:

        department = _department_name(
            user.get("department")
        )

        if department is not None:
            department_sizes[department] += 1

        assignments = user.get("assignedLicenses")

        if not isinstance(assignments, list):
            raise GraphSyncError(
                "Invalid or missing license assignments."
            )

        assigned_skus = set()

        for assignment in assignments:

            if not isinstance(assignment, dict):
                raise GraphSyncError(
                    "Invalid license assignment record."
                )

            assigned_skus.add(
                _required_string(
                    assignment,
                    "skuId",
                ).lower()
            )

        for sku_id in assigned_skus:

            if sku_id not in tools_by_sku:
                continue

            organization_assigned[sku_id] += 1

            if department is not None:
                assigned_counts[
                    (department, sku_id)
                ] += 1

    # Maintain a separate, latest-only detailed
    # inventory snapshot.

    if detailed_persistence_approved:

        latest_detail_snapshot = db.scalar(
            select(
                func.max(
                    DepartmentLicenseDetail.snapshot_date
                )
            )
        )

        if (
            latest_detail_snapshot is not None
            and snapshot_date < latest_detail_snapshot
        ):
            raise GraphSyncError(
                "Older department license inventory "
                "cannot replace the latest snapshot."
            )

    # Remove restricted inventory when approval
    # is revoked. Otherwise preserve unchanged rows.

    eligible_detail_keys = []

    if not detailed_persistence_approved:

        db.execute(
            delete(DepartmentLicenseDetail)
        )

    if detailed_persistence_approved:

        for department, total_users in (
            department_sizes.items()
        ):

            if total_users <= 0:
                raise GraphSyncError(
                    "Invalid department population."
                )

            department_record = _get_department(
                db,
                department,
            )

            for sku_id, tool in tools_by_sku.items():

                assigned_seats = assigned_counts.get(
                    (department, sku_id),
                    0,
                )

                if (
                    assigned_seats < 0
                    or assigned_seats > total_users
                ):
                    raise GraphSyncError(
                        "Invalid department license count."
                    )

                eligible_detail_keys.append(
                    (department_record.id, tool.id)
                )

                statement = insert(
                    DepartmentLicenseDetail
                ).values(
                    department_id=department_record.id,
                    tool_id=tool.id,
                    snapshot_date=snapshot_date,
                    assigned_seats=assigned_seats,
                    directory_users=total_users,
                )

                statement = statement.on_conflict_do_update(
                    constraint="uq_department_license_detail",
                    set_={
                        "assigned_seats":
                            statement.excluded.assigned_seats,
                        "directory_users":
                            statement.excluded.directory_users,
                    },
                    where=or_(
                        DepartmentLicenseDetail.assigned_seats
                        .is_distinct_from(
                            statement.excluded.assigned_seats
                        ),
                        DepartmentLicenseDetail.directory_users
                        .is_distinct_from(
                            statement.excluded.directory_users
                        ),
                    ),
                )

                db.execute(statement)

        stale_details = delete(
            DepartmentLicenseDetail
        )

        if eligible_detail_keys:

            stale_details = stale_details.where(
                or_(
                    DepartmentLicenseDetail.snapshot_date
                    != snapshot_date,

                    tuple_(
                        DepartmentLicenseDetail.department_id,
                        DepartmentLicenseDetail.tool_id,
                    ).not_in(eligible_detail_keys),
                )
            )

        db.execute(stale_details)

        logger.info(
            "Approved detailed department license "
            "inventory synchronized."
        )

    # Preserve the existing privacy-filtered
    # department license inventory.

    tool_ids = [
        tool.id
        for tool in tools_by_sku.values()
    ]

    # Track eligible records for selective cleanup.
    # Previous daily snapshots remain untouched.

    eligible_aggregate_keys = []

    saved_count = 0

    for sku_id, tool in tools_by_sku.items():

        eligible_groups = []

        for department, total_users in (
            department_sizes.items()
        ):

            if total_users < _MIN_GROUP_SIZE:
                continue

            assigned_seats = assigned_counts.get(
                (department, sku_id),
                0,
            )

            protected_count = _protect_count(
                assigned_seats,
                total_users,
            )

            if protected_count is None:
                continue

            eligible_groups.append(
                (
                    department,
                    total_users,
                    protected_count,
                )
            )

        published_assigned = sum(
            assigned
            for _, _, assigned
            in eligible_groups
        )

        published_population = sum(
            population
            for _, population, _
            in eligible_groups
        )

        residual_population = (
            len(directory_users)
            - published_population
        )

        residual_assigned = (
            organization_assigned[sku_id]
            - published_assigned
        )

        residual_unassigned = (
            residual_population
            - residual_assigned
        )

        if (
            0 < residual_population < _MIN_GROUP_SIZE
            or
            0 < residual_assigned < _MIN_GROUP_SIZE
            or
            0 < residual_unassigned < _MIN_GROUP_SIZE
        ):

            logger.info(
                "Department license aggregates suppressed "
                "to protect residual groups."
            )

            continue

        for (
            department,
            total_users,
            protected_count,
        ) in eligible_groups:

            department_record = _get_department(
                db,
                department,
            )

            statement = insert(
                DepartmentLicenseAggregate
            ).values(
                department_id=department_record.id,
                tool_id=tool.id,
                snapshot_date=snapshot_date,
                assigned_seats=protected_count,
                directory_users=total_users,
            )

            statement = statement.on_conflict_do_update(
                constraint=(
                    "uq_department_license_aggregate"
                ),
                set_={
                    "assigned_seats":
                        statement.excluded.assigned_seats,
                    "directory_users":
                        statement.excluded.directory_users,
                },
                where=or_(
                    DepartmentLicenseAggregate.assigned_seats
                    .is_distinct_from(
                        statement.excluded.assigned_seats
                    ),
                    DepartmentLicenseAggregate.directory_users
                    .is_distinct_from(
                        statement.excluded.directory_users
                    ),
                ),
            )

            db.execute(statement)

            eligible_aggregate_keys.append(
                (department_record.id, tool.id)
            )

            saved_count += 1

    # Remove obsolete and privacy-suppressed groups
    # from the current snapshot only.

    stale_aggregates = delete(
        DepartmentLicenseAggregate
    ).where(
        DepartmentLicenseAggregate.snapshot_date
        == snapshot_date,

        DepartmentLicenseAggregate.tool_id.in_(
            tool_ids
        ),
    )

    if eligible_aggregate_keys:

        stale_aggregates = stale_aggregates.where(
            tuple_(
                DepartmentLicenseAggregate.department_id,
                DepartmentLicenseAggregate.tool_id,
            ).not_in(eligible_aggregate_keys)
        )

    db.execute(stale_aggregates)

    return saved_count


def _get_department(
    db: Session,
    department_name: str,
) -> Department:

    department = db.scalar(
        select(Department).where(
            func.lower(Department.name)
            == department_name.lower()
        )
    )

    if department is None:

        department = Department(
            name=department_name
        )

        db.add(department)

        db.flush()

    return department


def _department_name(
    value: Any,
) -> str | None:

    if not isinstance(value, str):

        return None

    normalized = " ".join(
        value.split()
    ).lower()

    return normalized or None


def _protect_count(
    count: int | None,
    population: int,
) -> int | None:

    if count is None:

        return None

    if count < 0 or count > population:

        raise GraphSyncError(
            "Aggregate count is outside population bounds."
        )

    if 0 < count < _MIN_GROUP_SIZE:

        return None

    if 0 < population - count < _MIN_GROUP_SIZE:

        return None

    return count


def _sum_metric(
    rows: list[dict[str, Any]],
    column: str,
) -> int | None:

    minimum_group_size = max(
        10,
        settings.PRIVACY_MIN_GROUP_SIZE,
    )

    if len(rows) < minimum_group_size:

        return None

    values = [
        _optional_integer(
            row.get(column),
            column,
        )
        for row in rows
    ]

    if any(
        value is None
        for value in values
    ):

        return None

    positive_values = [
        value
        for value in values
        if value is not None and value > 0
    ]

    contributors = len(
        positive_values
    )

    if contributors == 0:

        return 0

    if contributors < minimum_group_size:

        return None

    total = sum(
        positive_values
    )

    largest_contributions = sorted(
        positive_values,
        reverse=True,
    )[:2]

    largest_contributor = (
        largest_contributions[0]
    )

    top_two_contributors = sum(
        largest_contributions
    )

    # Prevent a single contributor from dominating
    # an otherwise sufficiently large aggregate.

    if (
        largest_contributor * 100
        >
        total
        * settings.PRIVACY_MAX_SINGLE_CONTRIBUTOR_PERCENT
    ):

        return None

    # Preserve the existing top-two contributor
    # dominance protection.

    if (
        top_two_contributors * 100
        >
        total
        * settings.PRIVACY_MAX_TOP_TWO_CONTRIBUTORS_PERCENT
    ):

        return None

    return total


def _validate_unique(
    rows: list[dict[str, Any]],
    key: str,
    source: str,
) -> None:

    if not isinstance(rows, list):

        raise GraphSyncError(
            f"Invalid collection from {source}."
        )

    seen = set()

    for row in rows:

        if not isinstance(row, dict):

            raise GraphSyncError(
                f"Invalid record from {source}."
            )

        value = _required_string(
            row,
            key,
        ).casefold()

        if value in seen:

            raise GraphSyncError(
                f"Duplicate {key} in {source}."
            )

        seen.add(value)


def _required_string(
    row: dict[str, Any],
    field: str,
) -> str:

    value = row.get(field)

    if (
        not isinstance(value, str)
        or not value.strip()
    ):

        raise GraphSyncError(
            f"Missing required field: {field}."
        )

    return value.strip()


def _nonnegative_integer(
    value: Any,
    field: str,
) -> int:

    if isinstance(value, bool):

        raise GraphSyncError(
            f"Invalid integer for {field}."
        )

    try:

        result = int(
            str(value).replace(",", "").strip()
        )

    except (TypeError, ValueError):

        raise GraphSyncError(
            f"Invalid integer for {field}."
        ) from None

    if result < 0:

        raise GraphSyncError(
            f"Negative value for {field}."
        )

    return result


def _optional_integer(
    value: Any,
    field: str,
) -> int | None:

    if value is None:

        return None

    if (
        isinstance(value, str)
        and not value.strip()
    ):

        return None

    return _nonnegative_integer(
        value,
        field,
    )


def _parse_date(
    value: Any,
) -> date | None:

    if value is None:

        return None

    normalized = str(value).strip()

    if not normalized:

        return None

    for date_format in (
        "%Y-%m-%d",
        "%m/%d/%Y",
        "%m/%d/%y",
    ):

        try:

            return datetime.strptime(
                normalized,
                date_format,
            ).date()

        except ValueError:

            continue

    raise GraphSyncError(
        "Invalid Microsoft Graph report date."
    )
