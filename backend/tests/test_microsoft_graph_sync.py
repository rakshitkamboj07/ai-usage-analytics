
import os

from datetime import date

import pytest

from sqlalchemy import create_engine, func, inspect, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.db.base import Base

from app.models import (
    CopilotUsageAggregate,
    CopilotUsagePeriod,
    Department,
    DepartmentLicenseAggregate,
    License,
    LicenseInventory,
    TeamsActivityPeriod,
    Tool,
    User,
)

from app.services.microsoft_graph_sync import (
    GraphSyncError,
    sync_microsoft_graph,
)


COPILOT_SKU = "11111111-1111-4111-8111-111111111111"
TEAMS_SKU = "22222222-2222-4222-8222-222222222222"
OTHER_SKU = "33333333-3333-4333-8333-333333333333"

REFRESH_DATE = date(2026, 11, 16)

TEST_DATABASE_NAME = "ai_usage_analytics_test"


class FakeMicrosoftGraphClient:

    def __init__(self) -> None:

        self.users = []
        self.copilot_rows = []

        self.skus = [
            {
                "skuId": COPILOT_SKU,
                "skuPartNumber": "Microsoft_365_Copilot",
                "prepaidUnits": {"enabled": 50},
                "consumedUnits": 40,
            },
            {
                "skuId": TEAMS_SKU,
                "skuPartNumber": "Microsoft_Teams_Premium",
                "prepaidUnits": {"enabled": 50},
                "consumedUnits": 40,
            },
            {
                "skuId": OTHER_SKU,
                "skuPartNumber": (
                    "MICROSOFT_365_E7_WITHOUT_COPILOT"
                ),
                "prepaidUnits": {"enabled": 50},
                "consumedUnits": 20,
            },
        ]

        for index in range(40):

            department = (
                "Engineering"
                if index < 20
                else "Operations"
            )

            upn = f"user{index}@example.test"

            # Match the data-minimized directory response.
            # Display names and job titles are not required.

            self.users.append(
                {
                    "id": f"aad-user-{index}",
                    "userPrincipalName": upn,
                    "department": department,
                    "assignedLicenses": [
                        {"skuId": COPILOT_SKU},
                        {"skuId": TEAMS_SKU},
                    ],
                }
            )

            self.copilot_rows.append(
                {
                    "User Principal Name": upn,
                    "Report Refresh Date": "11/16/2026",
                    "Report Period": "90",
                    "Prompts submitted for All Apps": "45",
                    "Prompts submitted for Copilot Chat (work)": "10",
                    "Prompts submitted for Copilot Chat (web)": "3",
                    "Active Usage Days for All Apps": "20",
                    "Last Activity Date": "11/15/2026",
                    "Word Copilot Last Activity Date": "11/14/2026",
                }
            )

    def get_users(self) -> list[dict]:

        return self.users

    def get_subscribed_skus(self) -> list[dict]:

        return self.skus

    def get_copilot_usage_report(
        self,
        period: str,
    ) -> list[dict]:

        assert period == "D90"

        return self.copilot_rows

    def get_teams_user_activity_report(
        self,
        period: str,
    ) -> list[dict]:

        raise AssertionError(
            "Individual Teams activity must not be fetched."
        )


@pytest.fixture
def db_session():

    database_url = os.environ.get(
        "TEST_DATABASE_URL"
    )

    if not database_url:

        pytest.fail(
            "TEST_DATABASE_URL is not configured."
        )

    url = make_url(database_url)

    if (
        url.get_backend_name() != "postgresql"
        or url.database != TEST_DATABASE_NAME
        or url.host not in {
            "localhost",
            "127.0.0.1",
            "::1",
        }
        or url.query
    ):

        pytest.fail(
            "Unsafe test database configuration."
        )

    test_engine = create_engine(
        database_url,
        pool_pre_ping=True,
        hide_parameters=True,
    )

    schema_created = False

    try:

        with test_engine.connect() as connection:

            actual_database = connection.execute(
                text("SELECT current_database()")
            ).scalar_one()

            if actual_database != TEST_DATABASE_NAME:

                pytest.fail(
                    "Connected to an unexpected database."
                )

        existing_tables = inspect(
            test_engine
        ).get_table_names()

        if existing_tables:

            pytest.fail(
                "The test database is not empty. "
                "Existing tables will not be deleted."
            )

        Base.metadata.create_all(
            bind=test_engine
        )

        schema_created = True

        test_session = sessionmaker(
            bind=test_engine
        )

        with test_session() as db:

            yield db

    finally:

        try:

            if schema_created:

                Base.metadata.drop_all(
                    bind=test_engine
                )

        finally:

            test_engine.dispose()


@pytest.fixture
def graph_client() -> FakeMicrosoftGraphClient:

    return FakeMicrosoftGraphClient()


def _count(
    db: Session,
    model,
) -> int:

    return db.scalar(
        select(func.count()).select_from(model)
    )


def _organization(
    db: Session,
):

    return db.scalar(
        select(CopilotUsageAggregate).where(
            CopilotUsageAggregate.scope
            == "organization"
        )
    )


def _departments(
    db: Session,
):

    return db.scalars(
        select(CopilotUsageAggregate).where(
            CopilotUsageAggregate.scope
            == "department"
        )
    ).all()


def _assert_no_individual_persistence(
    db: Session,
) -> None:

    # The synchronization service must never persist
    # individual identities, usage or license assignments.

    assert _count(db, User) == 0

    assert _count(
        db,
        CopilotUsagePeriod,
    ) == 0

    assert _count(
        db,
        License,
    ) == 0

    assert _count(
        db,
        TeamsActivityPeriod,
    ) == 0


# --------------------------------------------------
# TEST 1: Organization aggregate persistence
# --------------------------------------------------

def test_organization_aggregate_persistence(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.period_code == "D90"
    assert result.directory_users == 40
    assert result.subscribed_skus == 3
    assert result.copilot_usage_rows == 40
    assert result.organization_aggregates == 1
    assert result.teams_activity_rows == 0

    aggregate = _organization(db_session)

    assert aggregate is not None

    assert aggregate.report_refresh_date == REFRESH_DATE
    assert aggregate.reported_users == 40
    assert aggregate.active_users == 40
    assert aggregate.prompts_all_apps == 1800
    assert aggregate.prompts_chat_work == 400
    assert aggregate.prompts_chat_web == 120
    assert aggregate.total_active_days == 800

    assert (
        aggregate.app_active_users["word_copilot"]
        == 40
    )

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 2: Department aggregate persistence
# --------------------------------------------------

def test_department_aggregate_persistence(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.department_aggregates == 2

    aggregates = _departments(
        db_session
    )

    assert len(aggregates) == 2

    assert _count(
        db_session,
        Department,
    ) == 2

    for aggregate in aggregates:

        assert aggregate.reported_users == 20
        assert aggregate.active_users == 20
        assert aggregate.prompts_all_apps == 900
        assert aggregate.prompts_chat_work == 200
        assert aggregate.prompts_chat_web == 60
        assert aggregate.total_active_days == 400

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 3: Idempotent synchronization
# --------------------------------------------------

def test_sync_is_idempotent(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    first_result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    second_result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert first_result == second_result

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 3

    assert _count(
        db_session,
        LicenseInventory,
    ) == 2

    assert _count(
        db_session,
        DepartmentLicenseAggregate,
    ) == 4

    assert _count(
        db_session,
        Tool,
    ) == 2

    assert _count(
        db_session,
        Department,
    ) == 2

    # Repeated synchronization must not create
    # individual employee or usage records.

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 4: Supported SKU classification
# --------------------------------------------------

def test_supported_sku_classification(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    copilot = db_session.scalar(
        select(Tool).where(
            Tool.graph_sku_id == COPILOT_SKU
        )
    )

    teams = db_session.scalar(
        select(Tool).where(
            Tool.graph_sku_id == TEAMS_SKU
        )
    )

    other = db_session.scalar(
        select(Tool).where(
            Tool.graph_sku_id == OTHER_SKU
        )
    )

    assert copilot is not None
    assert teams is not None

    assert (
        copilot.product_category
        == "paid_copilot"
    )

    assert (
        teams.product_category
        == "teams_premium"
    )

    assert other is None

    inventories = db_session.scalars(
        select(LicenseInventory)
    ).all()

    assert len(inventories) == 2

    for inventory in inventories:

        assert inventory.purchased_seats == 50
        assert inventory.consumed_seats == 40


# --------------------------------------------------
# TEST 5: Department license allocation
# --------------------------------------------------

def test_department_license_allocation(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.department_license_aggregates == 4

    allocations = db_session.scalars(
        select(DepartmentLicenseAggregate)
    ).all()

    assert len(allocations) == 4

    for allocation in allocations:

        assert allocation.assigned_seats == 20
        assert allocation.directory_users == 20

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 6: Unmatched report identity handling
# --------------------------------------------------

def test_unmatched_report_identity(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    graph_client.copilot_rows[0][
        "User Principal Name"
    ] = "missing@example.test"

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.unmatched_report_rows == 1
    assert result.organization_aggregates == 1
    assert result.department_aggregates == 0

    aggregate = _organization(
        db_session
    )

    assert aggregate is not None
    assert aggregate.reported_users == 40
    assert aggregate.prompts_all_apps == 1800

    assert len(
        _departments(db_session)
    ) == 0

    # Both matched and unmatched identities must
    # remain unpersisted. Organization aggregates
    # may include unmatched report rows.

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 7: Small-group privacy suppression
# --------------------------------------------------

def test_small_group_privacy_suppression(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    graph_client.users = (
        graph_client.users[:5]
    )

    graph_client.copilot_rows = (
        graph_client.copilot_rows[:5]
    )

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.organization_aggregates == 0
    assert result.department_aggregates == 0
    assert result.department_license_aggregates == 0

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 0

    assert _count(
        db_session,
        DepartmentLicenseAggregate,
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 8: Complementary privacy suppression
# --------------------------------------------------

def test_complementary_privacy_suppression(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    for user in graph_client.users[:5]:

        user["department"] = "Small Department"

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.organization_aggregates == 1
    assert result.department_aggregates == 0

    assert len(
        _departments(db_session)
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 9: Missing metrics remain null
# --------------------------------------------------

def test_missing_metrics_remain_null(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    graph_client.copilot_rows[0][
        "Prompts submitted for All Apps"
    ] = ""

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    aggregate = _organization(
        db_session
    )

    assert aggregate is not None

    assert aggregate.prompts_all_apps is None
    assert aggregate.prompts_chat_work == 400
    assert aggregate.prompts_chat_web == 120
    assert aggregate.active_users == 40


# --------------------------------------------------
# TEST 10: Invalid report period rejection
# --------------------------------------------------

def test_invalid_report_period_rejected(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    graph_client.copilot_rows[0][
        "Report Period"
    ] = "30"

    with pytest.raises(
        GraphSyncError,
        match="Unexpected Copilot report period",
    ):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    assert _count(
        db_session,
        Tool,
    ) == 0

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 0

    assert _count(
        db_session,
        LicenseInventory,
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 11: Transaction rollback
# --------------------------------------------------

def test_transaction_rollback_on_invalid_license(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    graph_client.skus[1][
        "consumedUnits"
    ] = -1

    with pytest.raises(
        GraphSyncError,
        match="Negative value",
    ):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    assert _count(
        db_session,
        Tool,
    ) == 0

    assert _count(
        db_session,
        Department,
    ) == 0

    assert _count(
        db_session,
        LicenseInventory,
    ) == 0

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 0

    assert _count(
        db_session,
        DepartmentLicenseAggregate,
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 12: Individual persistence prohibited
# --------------------------------------------------

def test_individual_usage_not_persisted(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    # Even if unexpected personal fields are returned
    # by a source, the synchronization service must
    # not persist them.

    for index, user in enumerate(
        graph_client.users
    ):

        user["displayName"] = (
            f"Test User {index}"
        )

        user["jobTitle"] = (
            "Test Analyst"
        )

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.organization_aggregates == 1
    assert result.department_aggregates == 2
    assert result.department_license_aggregates == 4
    assert result.teams_activity_rows == 0

    _assert_no_individual_persistence(
        db_session
    )

    # Verify that the privacy restriction does not
    # prevent legitimate aggregate analytics.

    organization = _organization(
        db_session
    )

    assert organization is not None

    assert organization.report_refresh_date == REFRESH_DATE
    assert organization.reported_users == 40
    assert organization.active_users == 40
    assert organization.prompts_all_apps == 1800
    assert organization.prompts_chat_work == 400
    assert organization.prompts_chat_web == 120
    assert organization.total_active_days == 800

    assert (
        organization.app_active_users["word_copilot"]
        == 40
    )

    departments = _departments(
        db_session
    )

    assert len(departments) == 2

    department_names = set(
        db_session.scalars(
            select(Department.name)
        ).all()
    )

    assert department_names == {
        "engineering",
        "operations",
    }

    for aggregate in departments:

        assert aggregate.reported_users == 20
        assert aggregate.active_users == 20
        assert aggregate.prompts_all_apps == 900
        assert aggregate.total_active_days == 400

    assert _count(
        db_session,
        LicenseInventory,
    ) == 2

    assert _count(
        db_session,
        DepartmentLicenseAggregate,
    ) == 4


# --------------------------------------------------
# TEST 13: Small metric contributor suppression
# --------------------------------------------------

def test_small_metric_contributor_suppression(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    for index, row in enumerate(
        graph_client.copilot_rows
    ):

        row[
            "Prompts submitted for Copilot Chat (work)"
        ] = (
            "10" if index < 5 else "0"
        )

    sync_microsoft_graph(
        db_session,
        graph_client,
        "D90",
    )

    aggregate = _organization(
        db_session
    )

    assert aggregate is not None

    assert aggregate.active_users == 40
    assert aggregate.prompts_chat_work is None
    assert aggregate.prompts_all_apps == 1800


# --------------------------------------------------
# TEST 14: Zero metric preserved
# --------------------------------------------------

def test_zero_metric_preserved(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    for row in graph_client.copilot_rows:

        row[
            "Prompts submitted for Copilot Chat (web)"
        ] = "0"

    sync_microsoft_graph(
        db_session,
        graph_client,
        "D90",
    )

    aggregate = _organization(
        db_session
    )

    assert aggregate is not None

    assert aggregate.prompts_chat_web == 0


# --------------------------------------------------
# TEST 15: License residual privacy suppression
# --------------------------------------------------

def test_license_residual_privacy_suppression(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    for index, user in enumerate(
        graph_client.users
    ):

        if 20 <= index < 35:

            user["assignedLicenses"] = [
                assignment
                for assignment in user["assignedLicenses"]
                if assignment["skuId"] != COPILOT_SKU
            ]

    sync_microsoft_graph(
        db_session,
        graph_client,
        "D90",
    )

    tool = db_session.scalar(
        select(Tool).where(
            Tool.graph_sku_id == COPILOT_SKU
        )
    )

    assert tool is not None

    aggregates = db_session.scalars(
        select(DepartmentLicenseAggregate).where(
            DepartmentLicenseAggregate.tool_id
            == tool.id
        )
    ).all()

    assert len(aggregates) == 0

    _assert_no_individual_persistence(
        db_session
    )


# --------------------------------------------------
# TEST 16: License overallocation preserved
# --------------------------------------------------

def test_license_overallocation_preserved(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    graph_client.skus[0][
        "prepaidUnits"
    ]["enabled"] = 30

    graph_client.skus[0][
        "consumedUnits"
    ] = 40

    sync_microsoft_graph(
        db_session,
        graph_client,
        "D90",
    )

    tool = db_session.scalar(
        select(Tool).where(
            Tool.graph_sku_id == COPILOT_SKU
        )
    )

    assert tool is not None

    inventory = db_session.scalar(
        select(LicenseInventory).where(
            LicenseInventory.tool_id
            == tool.id
        )
    )

    assert inventory is not None

    assert inventory.purchased_seats == 30
    assert inventory.consumed_seats == 40

    _assert_no_individual_persistence(
        db_session
    )



# --------------------------------------------------
# Observed application activity privacy tests
# --------------------------------------------------

@pytest.mark.parametrize(
    "approved",
    [False, True],
)
def test_observed_application_release_disabled(
    db_session,
    graph_client,
    monkeypatch,
    approved,
):
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        approved,
    )

    # Synthetic partial application activity.
    for row in graph_client.copilot_rows[25:]:
        row["Word Copilot Last Activity Date"] = ""

    sync_microsoft_graph(db_session, graph_client)

    db_session.expire_all()

    aggregate = _organization(db_session)

    assert aggregate is not None
    assert aggregate.active_users == 40

    if approved:
        assert aggregate.observed_app_active_users[
            "word_copilot"
        ] == 25
    else:
        assert aggregate.observed_app_active_users is None

    for department in _departments(db_session):
        assert department.observed_app_active_users is None

    _assert_no_individual_persistence(db_session)


def test_observed_application_snapshot_retention(
    db_session,
    graph_client,
    monkeypatch,
):
    from datetime import timedelta
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        True,
    )

    sync_microsoft_graph(db_session, graph_client)

    aggregate = _organization(db_session)

    assert aggregate is not None

    assert aggregate.observed_app_active_users[
        "word_copilot"
    ] == 40

    aggregate.report_refresh_date = (
        REFRESH_DATE - timedelta(days=1)
    )

    db_session.commit()

    sync_microsoft_graph(db_session, graph_client)

    db_session.expire_all()

    snapshots = db_session.scalars(
        select(CopilotUsageAggregate).where(
            CopilotUsageAggregate.scope == "organization",
            CopilotUsageAggregate.period_code == "D90",
        )
    ).all()

    assert len(snapshots) == 2

    for snapshot in snapshots:

        assert snapshot.prompts_all_apps == 1800

        if snapshot.report_refresh_date == REFRESH_DATE:

            assert snapshot.observed_app_active_users[
                "word_copilot"
            ] == 40

        else:

            assert snapshot.observed_app_active_users is None

    _assert_no_individual_persistence(db_session)



def test_observed_application_rejects_older_report(
    db_session,
    graph_client,
    monkeypatch,
):
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        True,
    )

    sync_microsoft_graph(db_session, graph_client)

    for row in graph_client.copilot_rows:
        row["Report Refresh Date"] = "11/15/2026"

    with pytest.raises(
        GraphSyncError,
        match="Older D90 report",
    ):
        sync_microsoft_graph(db_session, graph_client)

    db_session.expire_all()

    aggregate = _organization(db_session)

    assert aggregate is not None
    assert aggregate.report_refresh_date == REFRESH_DATE
    assert aggregate.prompts_all_apps == 1800

    assert aggregate.observed_app_active_users[
        "word_copilot"
    ] == 40

    _assert_no_individual_persistence(db_session)



def test_observed_application_revocation(
    db_session,
    graph_client,
    monkeypatch,
):
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )
    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        True,
    )

    sync_microsoft_graph(db_session, graph_client)

    aggregate = _organization(db_session)
    assert aggregate.observed_app_active_users["word_copilot"] == 40

    db_session.commit()

    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        False,
    )

    sync_microsoft_graph(db_session, graph_client)

    db_session.expire_all()
    aggregate = _organization(db_session)

    assert aggregate.observed_app_active_users is None
    assert aggregate.prompts_all_apps == 1800

    _assert_no_individual_persistence(db_session)


@pytest.mark.parametrize("period", ["D7", "D180"])
def test_observed_application_other_periods(
    db_session,
    graph_client,
    monkeypatch,
    period,
):
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )
    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        True,
    )

    sync_microsoft_graph(db_session, graph_client)

    for row in graph_client.copilot_rows:
        row["Report Period"] = period[1:]
        row["Active Usage Days for All Apps"] = "5"

    monkeypatch.setattr(
        graph_client,
        "get_copilot_usage_report",
        lambda requested_period: graph_client.copilot_rows,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
        period_code=period,
    )

    db_session.expire_all()

    snapshots = db_session.scalars(
        select(CopilotUsageAggregate).where(
            CopilotUsageAggregate.scope == "organization"
        )
    ).all()

    assert len(snapshots) == 2

    for snapshot in snapshots:
        if snapshot.period_code == "D90":
            assert snapshot.observed_app_active_users["word_copilot"] == 40
        else:
            assert snapshot.observed_app_active_users is None

    _assert_no_individual_persistence(db_session)



def test_unchanged_sync_preserves_row_versions(
    db_session: Session,
    graph_client: FakeMicrosoftGraphClient,
) -> None:

    from sqlalchemy import text

    tables = (
        "copilot_usage_aggregate",
        "license_inventory",
        "department_license_aggregate",
        "department_adoption_detail",
        "department_license_detail",
    )

    def capture_versions():
        return {
            table: [
                tuple(row)
                for row in db_session.execute(
                    text(
                        f"SELECT id, xmin::text, ctid::text "
                        f"FROM {table} ORDER BY id"
                    )
                ).all()
            ]
            for table in tables
        }

    first_result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    first_versions = capture_versions()

    assert first_versions["copilot_usage_aggregate"]
    assert first_versions["license_inventory"]
    assert first_versions["department_license_aggregate"]

    # Close the read transaction before the next sync.
    db_session.commit()

    second_result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    second_versions = capture_versions()

    assert first_result == second_result

    for table in tables:
        assert first_versions[table] == second_versions[table], (
            f"Unchanged records were rewritten in {table}."
        )
