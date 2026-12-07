
import pytest

from sqlalchemy import select

from app.core.config import settings

from app.models import (
    Department,
    DepartmentAdoptionDetail,
    CopilotUsageAggregate,
    LicenseInventory,
    DepartmentLicenseAggregate,
)

from app.services.microsoft_graph_sync import (
    GraphSyncError,
    sync_microsoft_graph,
)

from app.services.dashboard import (
    get_department_adoption_detail,
    get_department_breakdown,
)

from tests.test_microsoft_graph_sync import (
    db_session,
    graph_client,
    _count,
    _organization,
    _departments,
    _assert_no_individual_persistence,
    REFRESH_DATE,
)


ACTIVITY_COLUMN = "Active Usage Days for All Apps"

APPROVAL_CONTROLS = (
    "GRAPH_SYNC_LIVE_ENABLED",
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
)


# ============================================================
# FIXTURES
# ============================================================

@pytest.fixture
def approved_department_adoption(monkeypatch):

    for control in APPROVAL_CONTROLS:

        monkeypatch.setattr(
            settings,
            control,
            True,
        )

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
    )

    return settings


# ============================================================
# HELPERS
# ============================================================

def get_detail_records(db):

    rows = db.execute(
        select(
            Department.name,
            DepartmentAdoptionDetail.reported_users,
            DepartmentAdoptionDetail.active_users,
            DepartmentAdoptionDetail.report_refresh_date,
        )
        .select_from(DepartmentAdoptionDetail)
        .join(
            Department,
            Department.id
            == DepartmentAdoptionDetail.department_id,
        )
    ).all()

    return {
        row[0]: (
            row[1],
            row[2],
            row[3],
        )
        for row in rows
    }


def configure_partial_activity(graph_client):

    for index, row in enumerate(
        graph_client.copilot_rows
    ):

        active = (
            index < 15
            or 20 <= index < 35
        )

        row[ACTIVITY_COLUMN] = (
            "20" if active else "0"
        )

        if not active:

            row["Prompts submitted for All Apps"] = "0"

            row[
                "Prompts submitted for Copilot Chat (work)"
            ] = "0"

            row[
                "Prompts submitted for Copilot Chat (web)"
            ] = "0"

            row["Last Activity Date"] = ""

            row["Word Copilot Last Activity Date"] = ""


# ============================================================
# TEST 1: Complete Graph synchronization
# ============================================================

def test_full_sync_persists_department_adoption(
    db_session,
    graph_client,
    approved_department_adoption,
):

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.period_code == "D90"

    assert result.copilot_usage_rows == 40

    assert result.organization_aggregates == 1

    assert result.department_aggregates == 2

    records = get_detail_records(db_session)

    assert records == {
        "engineering": (
            20,
            20,
            REFRESH_DATE,
        ),
        "operations": (
            20,
            20,
            REFRESH_DATE,
        ),
    }

    _assert_no_individual_persistence(db_session)


# ============================================================
# TEST 2: Exact activity and reader suppression
# ============================================================

def test_exact_activity_preserves_reader_privacy(
    db_session,
    graph_client,
    approved_department_adoption,
):

    configure_partial_activity(graph_client)

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records == {
        "engineering": (
            20,
            15,
            REFRESH_DATE,
        ),
        "operations": (
            20,
            15,
            REFRESH_DATE,
        ),
    }

    organization = _organization(db_session)

    assert organization.reported_users == 40

    assert organization.active_users == 30

    reader_records = _departments(db_session)

    assert len(reader_records) == 2

    for record in reader_records:

        assert record.reported_users == 20

        assert record.active_users is None

        assert record.prompts_all_apps is None

        assert record.total_active_days is None

    _assert_no_individual_persistence(db_session)


# ============================================================
# TEST 3: End-to-end retrieval
# ============================================================

def test_full_sync_and_detail_retrieval(
    db_session,
    graph_client,
    approved_department_adoption,
):

    configure_partial_activity(graph_client)

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    report = get_department_adoption_detail(
        db_session
    )

    assert report.report_refresh_date == REFRESH_DATE

    assert len(report.departments) == 2

    for department in report.departments:

        assert department.reported_users == 20

        assert department.copilot_active_users == 15

        assert department.copilot_prompts is None

        assert department.total_active_days is None

    reader_report = get_department_breakdown(
        db_session
    )

    assert len(reader_report.departments) == 2

    for department in reader_report.departments:

        assert department.copilot_active_users is None


# ============================================================
# TEST 4: Required persistence approvals
# ============================================================

@pytest.mark.parametrize(
    "control",
    APPROVAL_CONTROLS[:-1],
)
def test_full_sync_blocks_unapproved_persistence(
    db_session,
    graph_client,
    approved_department_adoption,
    monkeypatch,
    control,
):

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 0

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 3


# ============================================================
# TEST 5: Persistence and release are separate
# ============================================================

def test_full_sync_without_release_approval(
    db_session,
    graph_client,
    approved_department_adoption,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
        False,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2

    report = get_department_adoption_detail(
        db_session
    )

    assert report.departments == []


# ============================================================
# TEST 6: Unmatched identities
# ============================================================

def test_unmatched_identity_suppresses_details(
    db_session,
    graph_client,
    approved_department_adoption,
):

    graph_client.copilot_rows[0][
        "User Principal Name"
    ] = "missing@example.test"

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.unmatched_report_rows == 1

    assert result.department_aggregates == 0

    assert get_detail_records(db_session) == {}

    _assert_no_individual_persistence(db_session)


# ============================================================
# TEST 7: Small department residual protection
# ============================================================

def test_small_department_residual_protection(
    db_session,
    graph_client,
    approved_department_adoption,
):

    for user in graph_client.users[:5]:

        user["department"] = "Small Department"

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.department_aggregates == 0

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 8: Missing activity values
# ============================================================

@pytest.mark.parametrize(
    "missing_value",
    [None, ""],
)
def test_missing_activity_suppresses_details(
    db_session,
    graph_client,
    approved_department_adoption,
    missing_value,
):

    graph_client.copilot_rows[0][
        ACTIVITY_COLUMN
    ] = missing_value

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 9: Idempotent synchronization
# ============================================================

def test_full_adoption_sync_idempotent(
    db_session,
    graph_client,
    approved_department_adoption,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    first_records = get_detail_records(db_session)

    db_session.commit()

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert get_detail_records(
        db_session
    ) == first_records

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2


# ============================================================
# TEST 10: Revoked persistence approval
# ============================================================

def test_full_sync_revocation_cleanup(
    db_session,
    graph_client,
    approved_department_adoption,
    monkeypatch,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2

    db_session.commit()

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED",
        False,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
        False,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert get_detail_records(db_session) == {}

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 3


# ============================================================
# TEST 11: Suppressed replacement removes old details
# ============================================================

def test_suppressed_sync_removes_previous_details(
    db_session,
    graph_client,
    approved_department_adoption,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2

    db_session.commit()

    for user in graph_client.users[:5]:

        user["department"] = "Small Department"

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 12: Invalid source rollback
# ============================================================

def test_invalid_source_rolls_back_adoption(
    db_session,
    graph_client,
    approved_department_adoption,
):

    graph_client.copilot_rows[0][
        ACTIVITY_COLUMN
    ] = "-1"

    with pytest.raises(GraphSyncError):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 0

    assert _count(
        db_session,
        CopilotUsageAggregate,
    ) == 0

    assert _count(
        db_session,
        LicenseInventory,
    ) == 0


# ============================================================
# TEST 13: Failed sync preserves previous data
# ============================================================

def test_failed_sync_preserves_adoption(
    db_session,
    graph_client,
    approved_department_adoption,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    previous_records = get_detail_records(db_session)

    db_session.commit()

    graph_client.skus[1]["consumedUnits"] = -1

    with pytest.raises(GraphSyncError):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    assert get_detail_records(
        db_session
    ) == previous_records


# ============================================================
# TEST 14: Existing license analytics preserved
# ============================================================

def test_adoption_preserves_license_analytics(
    db_session,
    graph_client,
    approved_department_adoption,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        LicenseInventory,
    ) == 2

    assert _count(
        db_session,
        DepartmentLicenseAggregate,
    ) == 4

    organization = _organization(db_session)

    assert organization.prompts_all_apps == 1800

    assert organization.total_active_days == 800

    _assert_no_individual_persistence(db_session)


# ============================================================
# TEST 15: Small organization clears stale details
# ============================================================

def test_small_organization_clears_previous_details(
    db_session,
    graph_client,
    approved_department_adoption,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2

    db_session.commit()

    graph_client.users = graph_client.users[:5]

    graph_client.copilot_rows = (
        graph_client.copilot_rows[:5]
    )

    result = sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert result.organization_aggregates == 0

    assert get_detail_records(db_session) == {}
