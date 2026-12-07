
from datetime import datetime, timedelta, timezone

import pytest

from sqlalchemy import select

from app.core.config import settings

from app.models import (
    Department,
    DepartmentAdoptionDetail,
)

from app.services.microsoft_graph_sync import (
    GraphSyncError,
    _sync_department_adoption_detail,
)

from tests.test_microsoft_graph_sync import (
    db_session,
    _count,
    _assert_no_individual_persistence,
)


TODAY = datetime.now(timezone.utc).date()

ACTIVITY_COLUMN = "Active Usage Days for All Apps"

PERSISTENCE_CONTROLS = (
    "GRAPH_SYNC_LIVE_ENABLED",
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED",
)


# ============================================================
# FIXTURES
# ============================================================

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
        "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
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

def make_rows(population, active):

    assert 0 <= active <= population

    return [
        {
            ACTIVITY_COLUMN: (
                "15" if index < active else "0"
            )
        }
        for index in range(population)
    ]


def make_departments():

    return {
        "engineering": make_rows(18, 16),
        "operations": make_rows(16, 14),
    }


def run_detail_sync(
    db,
    departments=None,
    residual_rows=None,
    period_code="D90",
    refresh_date=TODAY,
):

    if departments is None:
        departments = make_departments()

    if residual_rows is None:
        residual_rows = []

    organization_rows = [
        row
        for rows in departments.values()
        for row in rows
    ]

    organization_rows.extend(residual_rows)

    with db.begin():

        _sync_department_adoption_detail(
            db=db,
            department_rows=departments,
            organization_rows=organization_rows,
            period_code=period_code,
            refresh_date=refresh_date,
        )


def get_detail_records(db):

    rows = db.execute(
        select(
            Department.name,
            DepartmentAdoptionDetail.reported_users,
            DepartmentAdoptionDetail.active_users,
            DepartmentAdoptionDetail.period_code,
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
            row[4],
        )
        for row in rows
    }


# ============================================================
# TEST 1: Approved detailed persistence
# ============================================================

def test_approved_department_adoption_persistence(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    records = get_detail_records(db_session)

    assert len(records) == 2

    assert records["engineering"] == (
        18,
        16,
        "D90",
        TODAY,
    )

    assert records["operations"] == (
        16,
        14,
        "D90",
        TODAY,
    )

    _assert_no_individual_persistence(
        db_session
    )


# ============================================================
# TEST 2: Exact activity counts
# ============================================================

@pytest.mark.parametrize(
    "population,active",
    [
        (10, 0),
        (10, 1),
        (10, 9),
        (10, 10),
        (16, 14),
        (18, 16),
        (20, 5),
        (20, 19),
    ],
)
def test_exact_department_activity_counts(
    db_session,
    approved_department_persistence,
    population,
    active,
):

    run_detail_sync(
        db_session,
        departments={
            "engineering": make_rows(
                population,
                active,
            ),
        },
    )

    records = get_detail_records(db_session)

    assert records["engineering"] == (
        population,
        active,
        "D90",
        TODAY,
    )


# ============================================================
# TEST 3: Minimum department population
# ============================================================

@pytest.mark.parametrize(
    "population",
    [1, 5, 9],
)
def test_small_department_not_persisted(
    db_session,
    approved_department_persistence,
    population,
):

    run_detail_sync(
        db_session,
        departments={
            "small department": make_rows(
                population,
                population,
            ),
        },
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 4: Required persistence approvals
# ============================================================

@pytest.mark.parametrize(
    "control",
    PERSISTENCE_CONTROLS,
)
def test_missing_approval_blocks_persistence(
    db_session,
    approved_department_persistence,
    monkeypatch,
    control,
):

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    run_detail_sync(db_session)

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 0


# ============================================================
# TEST 5: Persistence and release are separate
# ============================================================

def test_persistence_allowed_without_release(
    db_session,
    approved_department_persistence,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
        False,
    )

    run_detail_sync(db_session)

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2


# ============================================================
# TEST 6: Small residual population
# ============================================================

@pytest.mark.parametrize(
    "population",
    [1, 5, 9],
)
def test_small_residual_population_suppressed(
    db_session,
    approved_department_persistence,
    population,
):

    run_detail_sync(
        db_session,
        residual_rows=make_rows(
            population,
            population,
        ),
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 7: Small residual activity groups
# ============================================================

@pytest.mark.parametrize(
    "population,active",
    [
        (20, 1),
        (20, 9),
        (20, 11),
        (20, 19),
    ],
)
def test_small_residual_activity_suppressed(
    db_session,
    approved_department_persistence,
    population,
    active,
):

    run_detail_sync(
        db_session,
        residual_rows=make_rows(
            population,
            active,
        ),
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 8: Eligible residual groups
# ============================================================

@pytest.mark.parametrize(
    "population,active",
    [
        (10, 0),
        (10, 10),
        (20, 10),
    ],
)
def test_eligible_residual_groups(
    db_session,
    approved_department_persistence,
    population,
    active,
):

    run_detail_sync(
        db_session,
        residual_rows=make_rows(
            population,
            active,
        ),
    )

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2


# ============================================================
# TEST 9: Missing activity values
# ============================================================

@pytest.mark.parametrize(
    "missing_value",
    [None, "", "   "],
)
def test_missing_activity_not_estimated(
    db_session,
    approved_department_persistence,
    missing_value,
):

    departments = make_departments()

    departments["engineering"][0][
        ACTIVITY_COLUMN
    ] = missing_value

    run_detail_sync(
        db_session,
        departments=departments,
    )

    assert get_detail_records(db_session) == {}


def test_missing_activity_column(
    db_session,
    approved_department_persistence,
):

    departments = make_departments()

    departments["engineering"][0].pop(
        ACTIVITY_COLUMN
    )

    run_detail_sync(
        db_session,
        departments=departments,
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 10: Invalid activity values
# ============================================================

@pytest.mark.parametrize(
    "invalid_value",
    ["-1", "91", "invalid", True],
)
def test_invalid_activity_rejected(
    db_session,
    approved_department_persistence,
    invalid_value,
):

    departments = make_departments()

    departments["engineering"][0][
        ACTIVITY_COLUMN
    ] = invalid_value

    with pytest.raises(GraphSyncError):

        run_detail_sync(
            db_session,
            departments=departments,
        )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 11: D90 restriction
# ============================================================

@pytest.mark.parametrize(
    "period_code",
    ["D7", "D180"],
)
def test_non_d90_not_persisted(
    db_session,
    approved_department_persistence,
    period_code,
):

    run_detail_sync(
        db_session,
        period_code=period_code,
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 12: Idempotent synchronization
# ============================================================

def test_department_adoption_sync_idempotent(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    first_records = get_detail_records(
        db_session
    )

    db_session.commit()

    run_detail_sync(db_session)

    second_records = get_detail_records(
        db_session
    )

    assert first_records == second_records

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2


# ============================================================
# TEST 13: Updated activity counts
# ============================================================

def test_department_adoption_updates_counts(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    db_session.commit()

    run_detail_sync(
        db_session,
        departments={
            "engineering": make_rows(18, 17),
            "operations": make_rows(16, 15),
        },
    )

    records = get_detail_records(db_session)

    assert records["engineering"] == (
        18,
        17,
        "D90",
        TODAY,
    )

    assert records["operations"] == (
        16,
        15,
        "D90",
        TODAY,
    )


# ============================================================
# TEST 14: Latest snapshot retention
# ============================================================

def test_old_department_adoption_removed(
    db_session,
    approved_department_persistence,
):

    older_date = TODAY - timedelta(days=1)

    run_detail_sync(
        db_session,
        refresh_date=older_date,
    )

    db_session.commit()

    run_detail_sync(
        db_session,
        refresh_date=TODAY,
    )

    records = get_detail_records(db_session)

    assert len(records) == 2

    assert all(
        record[3] == TODAY
        for record in records.values()
    )


# ============================================================
# TEST 15: Older snapshot rejection
# ============================================================

def test_older_snapshot_rejected(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    previous_records = get_detail_records(
        db_session
    )

    db_session.commit()

    with pytest.raises(GraphSyncError):

        run_detail_sync(
            db_session,
            refresh_date=(
                TODAY - timedelta(days=1)
            ),
        )

    assert get_detail_records(
        db_session
    ) == previous_records


# ============================================================
# TEST 16: Future snapshot rejection
# ============================================================

def test_future_snapshot_rejected(
    db_session,
    approved_department_persistence,
):

    with pytest.raises(GraphSyncError):

        run_detail_sync(
            db_session,
            refresh_date=(
                TODAY + timedelta(days=1)
            ),
        )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 17: Revoked persistence approval
# ============================================================

@pytest.mark.parametrize(
    "control",
    PERSISTENCE_CONTROLS,
)
def test_revoked_approval_removes_details(
    db_session,
    approved_department_persistence,
    monkeypatch,
    control,
):

    run_detail_sync(db_session)

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2

    db_session.commit()

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    run_detail_sync(db_session)

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 0


# ============================================================
# TEST 18: Failed sync preserves previous data
# ============================================================

def test_failed_sync_preserves_previous_data(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    previous_records = get_detail_records(
        db_session
    )

    db_session.commit()

    departments = make_departments()

    departments["engineering"][0][
        ACTIVITY_COLUMN
    ] = "999"

    with pytest.raises(GraphSyncError):

        run_detail_sync(
            db_session,
            departments=departments,
        )

    assert get_detail_records(
        db_session
    ) == previous_records


# ============================================================
# TEST 19: Suppressed replacement clears stale data
# ============================================================

def test_suppressed_snapshot_removes_old_details(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(
        db_session,
        refresh_date=(
            TODAY - timedelta(days=1)
        ),
    )

    db_session.commit()

    run_detail_sync(
        db_session,
        residual_rows=make_rows(5, 5),
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 20: Non-D90 preserves approved D90 data
# ============================================================

def test_non_d90_preserves_existing_snapshot(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    previous_records = get_detail_records(
        db_session
    )

    db_session.commit()

    run_detail_sync(
        db_session,
        period_code="D7",
    )

    assert get_detail_records(
        db_session
    ) == previous_records


# ============================================================
# TEST 21: Higher configured privacy threshold
# ============================================================

def test_configured_minimum_group_size(
    db_session,
    approved_department_persistence,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        20,
    )

    run_detail_sync(
        db_session,
        departments={
            "engineering": make_rows(18, 16),
        },
    )

    assert get_detail_records(db_session) == {}


# ============================================================
# TEST 22: No individual employee persistence
# ============================================================

def test_adoption_does_not_persist_individuals(
    db_session,
    approved_department_persistence,
):

    run_detail_sync(db_session)

    assert _count(
        db_session,
        DepartmentAdoptionDetail,
    ) == 2

    _assert_no_individual_persistence(
        db_session
    )
