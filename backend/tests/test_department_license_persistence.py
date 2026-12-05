from datetime import timedelta

import pytest

from sqlalchemy import select

from app.core.config import settings

from app.models import (
    Department,
    DepartmentLicenseAggregate,
    DepartmentLicenseDetail,
    Tool,
)

from app.services.microsoft_graph_sync import (
    GraphSyncError,
    sync_microsoft_graph,
)

from tests.test_microsoft_graph_sync import (
    db_session,
    graph_client,
    _count,
    _assert_no_individual_persistence,
    COPILOT_SKU,
    TEAMS_SKU,
    OTHER_SKU,
)


# ============================================================
# FIXTURES
# ============================================================

PERSISTENCE_CONTROLS = (
    "GRAPH_SYNC_LIVE_ENABLED",
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    "PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED",
    "PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED",
)


@pytest.fixture
def approved_department_persistence(monkeypatch):

    for control in PERSISTENCE_CONTROLS:

        monkeypatch.setattr(
            settings,
            control,
            True,
        )

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED",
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
            Tool.graph_sku_id,
            DepartmentLicenseDetail.directory_users,
            DepartmentLicenseDetail.assigned_seats,
        )
        .select_from(DepartmentLicenseDetail)
        .join(
            Department,
            Department.id
            == DepartmentLicenseDetail.department_id,
        )
        .join(
            Tool,
            Tool.id
            == DepartmentLicenseDetail.tool_id,
        )
    ).all()

    return {
        (row[0], row[1]): (row[2], row[3])
        for row in rows
    }


def configure_small_department(
    graph_client,
    population=5,
    assigned=2,
):

    for index, user in enumerate(
        graph_client.users
    ):

        if index >= population:
            continue

        user["department"] = "Small Department"

        user["assignedLicenses"] = [
            {"skuId": TEAMS_SKU}
        ]

        if index < assigned:

            user["assignedLicenses"].append(
                {"skuId": COPILOT_SKU}
            )

    graph_client.skus[0]["consumedUnits"] = (
        len(graph_client.users)
        - population
        + assigned
    )


# ============================================================
# TEST 1: Approved detailed persistence
# ============================================================

def test_approved_department_detail_persistence(
    db_session,
    graph_client,
    approved_department_persistence,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert len(records) == 4

    assert records[
        ("engineering", COPILOT_SKU)
    ] == (20, 20)

    assert records[
        ("engineering", TEAMS_SKU)
    ] == (20, 20)

    assert records[
        ("operations", COPILOT_SKU)
    ] == (20, 20)

    assert records[
        ("operations", TEAMS_SKU)
    ] == (20, 20)

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 2: Exact small department counts
# ============================================================

@pytest.mark.parametrize(
    "population,assigned",
    [
        (1, 1),
        (3, 1),
        (5, 2),
        (9, 4),
        (9, 9),
        (20, 1),
        (20, 9),
        (20, 19),
    ],
)
def test_small_department_exact_persistence(
    db_session,
    graph_client,
    approved_department_persistence,
    population,
    assigned,
):

    configure_small_department(
        graph_client,
        population=population,
        assigned=assigned,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("small department", COPILOT_SKU)
    ] == (
        population,
        assigned,
    )

    assert records[
        ("small department", TEAMS_SKU)
    ] == (
        population,
        population,
    )

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 3: Genuine zero assignments
# ============================================================

def test_zero_assignments_persisted(
    db_session,
    graph_client,
    approved_department_persistence,
):

    configure_small_department(
        graph_client,
        population=5,
        assigned=0,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("small department", COPILOT_SKU)
    ] == (5, 0)

    assert records[
        ("small department", TEAMS_SKU)
    ] == (5, 5)


# ============================================================
# TEST 4: Multiple departments
# ============================================================

def test_multiple_departments_persisted(
    db_session,
    graph_client,
    approved_department_persistence,
):

    department_names = [
        "Data Engineering",
        "Data Practice",
        "Enterprise",
        "Enterprise AI Practice",
        "Retail and Consumer",
    ]

    for index, user in enumerate(
        graph_client.users
    ):

        user["department"] = (
            department_names[index // 8]
        )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert len(records) == 10

    for department in department_names:

        for sku in (COPILOT_SKU, TEAMS_SKU):

            assert records[
                (department.lower(), sku)
            ] == (8, 8)

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 5: Required persistence approvals
# ============================================================

@pytest.mark.parametrize(
    "control",
    PERSISTENCE_CONTROLS,
)
def test_missing_approval_blocks_persistence(
    db_session,
    graph_client,
    approved_department_persistence,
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
        DepartmentLicenseDetail,
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 6: Persistence and release are separate
# ============================================================

def test_persistence_allowed_without_release(
    db_session,
    graph_client,
    approved_department_persistence,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED",
        False,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentLicenseDetail,
    ) == 4


# ============================================================
# TEST 7: Idempotent synchronization
# ============================================================

def test_department_detail_sync_idempotent(
    db_session,
    graph_client,
    approved_department_persistence,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    first_records = get_detail_records(
        db_session
    )

    db_session.commit()

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    second_records = get_detail_records(
        db_session
    )

    assert first_records == second_records

    assert _count(
        db_session,
        DepartmentLicenseDetail,
    ) == 4

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 8: Updated assignment values
# ============================================================

def test_department_detail_updates_counts(
    db_session,
    graph_client,
    approved_department_persistence,
):

    configure_small_department(
        graph_client,
        population=5,
        assigned=2,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert get_detail_records(db_session)[
        ("small department", COPILOT_SKU)
    ] == (5, 2)

    db_session.commit()

    configure_small_department(
        graph_client,
        population=5,
        assigned=4,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert get_detail_records(db_session)[
        ("small department", COPILOT_SKU)
    ] == (5, 4)


# ============================================================
# TEST 9: Latest snapshot retention
# ============================================================

def test_old_department_details_removed(
    db_session,
    graph_client,
    approved_department_persistence,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = db_session.scalars(
        select(DepartmentLicenseDetail)
    ).all()

    assert len(records) == 4

    current_snapshot = records[0].snapshot_date

    older_snapshot = (
        current_snapshot - timedelta(days=1)
    )

    for record in records:

        record.snapshot_date = older_snapshot

    db_session.commit()

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    db_session.expire_all()

    records = db_session.scalars(
        select(DepartmentLicenseDetail)
    ).all()

    assert len(records) == 4

    assert all(
        record.snapshot_date == current_snapshot
        for record in records
    )


# ============================================================
# TEST 10: Reject older inventory snapshots
# ============================================================

def test_older_department_snapshot_rejected(
    db_session,
    graph_client,
    approved_department_persistence,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = db_session.scalars(
        select(DepartmentLicenseDetail)
    ).all()

    newer_snapshot = (
        records[0].snapshot_date
        + timedelta(days=1)
    )

    for record in records:

        record.snapshot_date = newer_snapshot

    db_session.commit()

    with pytest.raises(GraphSyncError):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    db_session.expire_all()

    records = db_session.scalars(
        select(DepartmentLicenseDetail)
    ).all()

    assert len(records) == 4

    assert all(
        record.snapshot_date == newer_snapshot
        for record in records
    )


# ============================================================
# TEST 11: Revoked persistence approval
# ============================================================

@pytest.mark.parametrize(
    "control",
    PERSISTENCE_CONTROLS,
)
def test_revoked_approval_removes_details(
    db_session,
    graph_client,
    approved_department_persistence,
    monkeypatch,
    control,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    assert _count(
        db_session,
        DepartmentLicenseDetail,
    ) == 4

    db_session.commit()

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
        DepartmentLicenseDetail,
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 12: Reader privacy remains unchanged
# ============================================================

def test_reader_small_department_suppression(
    db_session,
    graph_client,
    approved_department_persistence,
):

    configure_small_department(
        graph_client,
        population=5,
        assigned=2,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("small department", COPILOT_SKU)
    ] == (5, 2)

    department = db_session.scalar(
        select(Department).where(
            Department.name == "small department"
        )
    )

    assert department is not None

    reader_records = db_session.scalars(
        select(DepartmentLicenseAggregate).where(
            DepartmentLicenseAggregate.department_id
            == department.id
        )
    ).all()

    assert reader_records == []


# ============================================================
# TEST 13: Complementary suppression preserved
# ============================================================

def test_reader_residual_suppression_preserved(
    db_session,
    graph_client,
    approved_department_persistence,
):

    for index, user in enumerate(
        graph_client.users
    ):

        if 20 <= index < 35:

            user["assignedLicenses"] = [
                assignment
                for assignment
                in user["assignedLicenses"]
                if assignment["skuId"] != COPILOT_SKU
            ]

    graph_client.skus[0]["consumedUnits"] = 25

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("engineering", COPILOT_SKU)
    ] == (20, 20)

    assert records[
        ("operations", COPILOT_SKU)
    ] == (20, 5)

    tool = db_session.scalar(
        select(Tool).where(
            Tool.graph_sku_id == COPILOT_SKU
        )
    )

    reader_records = db_session.scalars(
        select(DepartmentLicenseAggregate).where(
            DepartmentLicenseAggregate.tool_id
            == tool.id
        )
    ).all()

    assert reader_records == []


# ============================================================
# TEST 14: Unsupported SKU exclusion
# ============================================================

def test_unsupported_sku_not_persisted(
    db_session,
    graph_client,
    approved_department_persistence,
):

    graph_client.users[0][
        "assignedLicenses"
    ].append(
        {"skuId": OTHER_SKU}
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert len(records) == 4

    assert all(
        sku != OTHER_SKU
        for _, sku in records
    )


# ============================================================
# TEST 15: Duplicate user assignments
# ============================================================

def test_duplicate_assignments_not_counted_twice(
    db_session,
    graph_client,
    approved_department_persistence,
):

    graph_client.users[0][
        "assignedLicenses"
    ].append(
        {"skuId": COPILOT_SKU}
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("engineering", COPILOT_SKU)
    ] == (20, 20)


# ============================================================
# TEST 16: Invalid source data rollback
# ============================================================

def test_invalid_license_rolls_back_details(
    db_session,
    graph_client,
    approved_department_persistence,
):

    graph_client.skus[1][
        "consumedUnits"
    ] = -1

    with pytest.raises(GraphSyncError):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    assert _count(
        db_session,
        DepartmentLicenseDetail,
    ) == 0

    assert _count(
        db_session,
        DepartmentLicenseAggregate,
    ) == 0

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 17: Failed synchronization preserves prior data
# ============================================================

def test_failed_sync_preserves_previous_details(
    db_session,
    graph_client,
    approved_department_persistence,
):

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    previous_records = get_detail_records(
        db_session
    )

    db_session.commit()

    graph_client.skus[1][
        "consumedUnits"
    ] = -1

    with pytest.raises(GraphSyncError):

        sync_microsoft_graph(
            db_session,
            graph_client,
        )

    db_session.expire_all()

    assert get_detail_records(
        db_session
    ) == previous_records


# ============================================================
# TEST 18: Missing department names
# ============================================================

def test_missing_department_not_persisted(
    db_session,
    graph_client,
    approved_department_persistence,
):

    graph_client.users[0]["department"] = None

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("engineering", COPILOT_SKU)
    ] == (19, 19)

    assert records[
        ("operations", COPILOT_SKU)
    ] == (20, 20)

    assert len(records) == 4


# ============================================================
# TEST 19: No individual employee persistence
# ============================================================

def test_detail_does_not_persist_individuals(
    db_session,
    graph_client,
    approved_department_persistence,
):

    configure_small_department(
        graph_client,
        population=1,
        assigned=1,
    )

    sync_microsoft_graph(
        db_session,
        graph_client,
    )

    records = get_detail_records(db_session)

    assert records[
        ("small department", COPILOT_SKU)
    ] == (1, 1)

    _assert_no_individual_persistence(
        db_session
    )