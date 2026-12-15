from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

import pytest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from pydantic import ValidationError

from app.api.v1 import dashboard
from app.api.v1.router import router

from app.core.config import settings
from app.core.security import require_analytics_reader

from app.db.session import get_db

from app.schemas.data_sources import (
    DataSourcesReport,
    DatasetDates,
    InventoryCoverage,
    SyncHealth,
    SyncRun,
)

from app.services.data_sources import (
    get_data_sources,
)


# ==========================================
# SECTION 01 - Test Configuration
# ==========================================


NOW = datetime(
    2026,
    12,
    14,
    12,
    0,
    0,
    tzinfo=timezone.utc,
)

TODAY = NOW.date()

ENDPOINT = "/api/v1/dashboard/data-sources"


# ==========================================
# SECTION 02 - Test Helpers
# ==========================================


def make_run(
    run_id=1,
    execution_mode="live",
    status="succeeded",
):

    started_at = NOW - timedelta(
        minutes=100 - run_id
    )

    running = status == "running"

    if status == "failed":
        error_code = "graph_request_error"

    elif status == "interrupted":
        error_code = "interrupted"

    else:
        error_code = None

    return SyncRun(
        id=run_id,
        period_code="D90",
        trigger_type="scheduled",
        execution_mode=execution_mode,
        status=status,
        started_at=started_at,
        completed_at=(
            None
            if running
            else started_at + timedelta(seconds=7)
        ),
        duration_seconds=(
            None if running else 7
        ),
        error_code=error_code,
    )


def make_coverage():

    return InventoryCoverage(
        window_start=TODAY - timedelta(days=29),
        window_end=TODAY,
        complete_dates=[
            TODAY - timedelta(days=2),
            TODAY - timedelta(days=1),
            TODAY,
        ],
    )


def make_datasets():

    return DatasetDates(
        license_inventory=TODAY,
        copilot_usage_d90=TODAY - timedelta(days=2),
        department_licenses=TODAY,
        copilot_trends_refresh=(
            TODAY - timedelta(days=2)
        ),
        copilot_trends_latest_observation=(
            TODAY - timedelta(days=2)
        ),
    )


def make_report():

    run = make_run()

    return DataSourcesReport(
        generated_at=NOW,
        datasets=make_datasets(),
        sync_health=SyncHealth(
            last_successful_live=run,
            recent_runs=[run],
        ),
        inventory_coverage=make_coverage(),
        source_limitations=[
            "Verified inventory snapshots only."
        ],
    )


# ==========================================
# SECTION 03 - Isolated API Fixtures
# ==========================================


@pytest.fixture
def test_app():

    application = FastAPI()

    application.include_router(
        router,
        prefix="/api/v1",
    )

    yield application

    application.dependency_overrides.clear()


@pytest.fixture
def authorized_client(
    test_app,
    monkeypatch,
):

    def reader_override():
        return object()

    def database_override():
        yield object()

    test_app.dependency_overrides[
        require_analytics_reader
    ] = reader_override

    test_app.dependency_overrides[
        get_db
    ] = database_override

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    monkeypatch.setattr(
        dashboard,
        "get_data_sources",
        lambda db: make_report(),
    )

    with TestClient(test_app) as client:
        yield client


# ==========================================
# SECTION 04 - API Authorization
# ==========================================


def test_unauthenticated_request_is_rejected(
    test_app,
):

    with TestClient(test_app) as client:

        response = client.get(ENDPOINT)

        assert response.status_code == 401


def test_authorized_request_succeeds(
    authorized_client,
):

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 200


def test_privacy_release_required(
    authorized_client,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 503


def test_response_caching_disabled(
    authorized_client,
):

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 200

    assert response.headers.get(
        "cache-control"
    ) == "no-store"


def test_response_contains_expected_fields(
    authorized_client,
):

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 200

    payload = response.json()

    assert set(payload) == {
        "generated_at",
        "datasets",
        "sync_health",
        "inventory_coverage",
        "source_limitations",
    }


def test_service_permission_error_returns_503(
    authorized_client,
    monkeypatch,
):

    def denied_service(db):
        raise PermissionError(
            "Analytics release unavailable."
        )

    monkeypatch.setattr(
        dashboard,
        "get_data_sources",
        denied_service,
    )

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 503

    assert response.headers.get(
        "cache-control"
    ) == "no-store"


def test_service_denies_unapproved_release(
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    with pytest.raises(PermissionError):

        get_data_sources(object())


# ==========================================
# SECTION 05 - Synchronization Health
# ==========================================


def test_successful_live_sync_rate():

    run = make_run()

    health = SyncHealth(
        last_successful_live=run,
        recent_runs=[run],
    )

    assert health.finished_live_count == 1

    assert health.success_rate_percent == 100.0


def test_empty_history_returns_null_rate():

    health = SyncHealth(
        last_successful_live=None,
        recent_runs=[],
    )

    assert health.finished_live_count == 0

    assert health.success_rate_percent is None


def test_dry_runs_excluded_from_success_rate():

    live = make_run(1)

    dry_run = make_run(
        2,
        execution_mode="dry_run",
    )

    health = SyncHealth(
        last_successful_live=live,
        recent_runs=[
            dry_run,
            live,
        ],
    )

    assert health.finished_live_count == 1

    assert health.success_rate_percent == 100.0


def test_dry_runs_only_return_null_rate():

    dry_run = make_run(
        execution_mode="dry_run",
    )

    health = SyncHealth(
        last_successful_live=None,
        recent_runs=[dry_run],
    )

    assert health.finished_live_count == 0

    assert health.success_rate_percent is None


def test_running_sync_excluded():

    running = make_run(
        2,
        status="running",
    )

    successful = make_run(1)

    health = SyncHealth(
        last_successful_live=successful,
        recent_runs=[
            running,
            successful,
        ],
    )

    assert health.finished_live_count == 1

    assert health.success_rate_percent == 100.0


def test_failed_sync_reduces_success_rate():

    failed = make_run(
        2,
        status="failed",
    )

    successful = make_run(1)

    health = SyncHealth(
        last_successful_live=successful,
        recent_runs=[
            failed,
            successful,
        ],
    )

    assert health.finished_live_count == 2

    assert health.success_rate_percent == 50.0


def test_interrupted_sync_reduces_success_rate():

    interrupted = make_run(
        2,
        status="interrupted",
    )

    successful = make_run(1)

    health = SyncHealth(
        last_successful_live=successful,
        recent_runs=[
            interrupted,
            successful,
        ],
    )

    assert health.finished_live_count == 2

    assert health.success_rate_percent == 50.0


def test_success_rate_matches_verified_example():

    runs = [
        make_run(
            run_id,
            status=(
                "failed"
                if run_id == 1
                else "succeeded"
            ),
        )
        for run_id in range(26, 0, -1)
    ]

    health = SyncHealth(
        last_successful_live=runs[0],
        recent_runs=runs,
    )

    assert health.finished_live_count == 26

    assert health.success_rate_percent == 96.15


def test_duplicate_sync_runs_rejected():

    run = make_run()

    with pytest.raises(ValidationError):

        SyncHealth(
            last_successful_live=run,
            recent_runs=[
                run,
                run,
            ],
        )


def test_incorrect_history_order_rejected():

    older = make_run(1)

    newer = make_run(2)

    with pytest.raises(ValidationError):

        SyncHealth(
            last_successful_live=newer,
            recent_runs=[
                older,
                newer,
            ],
        )


def test_dry_run_cannot_be_latest_live_success():

    dry_run = make_run(
        execution_mode="dry_run",
    )

    with pytest.raises(ValidationError):

        SyncHealth(
            last_successful_live=dry_run,
            recent_runs=[dry_run],
        )


def test_more_than_30_runs_rejected():

    runs = [
        make_run(run_id)
        for run_id in range(31, 0, -1)
    ]

    with pytest.raises(ValidationError):

        SyncHealth(
            last_successful_live=runs[0],
            recent_runs=runs,
        )


# ==========================================
# SECTION 06 - Synchronization Lifecycle
# ==========================================


def test_negative_duration_rejected():

    data = make_run().model_dump()

    data["duration_seconds"] = -1

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


def test_running_sync_with_completion_rejected():

    data = make_run().model_dump()

    data["status"] = "running"

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


def test_failed_sync_without_error_rejected():

    data = make_run().model_dump()

    data["status"] = "failed"

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


def test_invalid_error_code_rejected():

    data = make_run(
        status="failed"
    ).model_dump()

    data["error_code"] = "raw_database_exception"

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


def test_completion_before_start_rejected():

    data = make_run().model_dump()

    data["completed_at"] = (
        data["started_at"]
        - timedelta(seconds=10)
    )

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


def test_timezone_naive_timestamp_rejected():

    data = make_run().model_dump()

    data["started_at"] = datetime(
        2026,
        12,
        14,
        10,
        0,
        0,
    )

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


# ==========================================
# SECTION 07 - Inventory Coverage
# ==========================================


def test_valid_inventory_coverage():

    coverage = make_coverage()

    assert len(
        coverage.complete_dates
    ) == 3

    assert (
        coverage.window_end
        - coverage.window_start
    ).days == 29


def test_duplicate_inventory_dates_rejected():

    with pytest.raises(ValidationError):

        InventoryCoverage(
            window_start=(
                TODAY - timedelta(days=29)
            ),
            window_end=TODAY,
            complete_dates=[
                TODAY,
                TODAY,
            ],
        )


def test_invalid_coverage_window_rejected():

    with pytest.raises(ValidationError):

        InventoryCoverage(
            window_start=(
                TODAY - timedelta(days=10)
            ),
            window_end=TODAY,
            complete_dates=[TODAY],
        )


def test_outside_window_date_rejected():

    with pytest.raises(ValidationError):

        InventoryCoverage(
            window_start=(
                TODAY - timedelta(days=29)
            ),
            window_end=TODAY,
            complete_dates=[
                TODAY + timedelta(days=1),
            ],
        )


def test_missing_dates_remain_missing():

    coverage = InventoryCoverage(
        window_start=(
            TODAY - timedelta(days=29)
        ),
        window_end=TODAY,
        complete_dates=[],
    )

    assert coverage.complete_dates == []


# ==========================================
# SECTION 08 - Dataset Integrity
# ==========================================


def test_invalid_trend_observation_rejected():

    data = make_datasets().model_dump()

    data["copilot_trends_latest_observation"] = (
        TODAY + timedelta(days=1)
    )

    with pytest.raises(ValidationError):

        DatasetDates.model_validate(data)


def test_unavailable_dataset_dates_supported():

    datasets = DatasetDates(
        license_inventory=None,
        copilot_usage_d90=None,
        department_licenses=None,
        copilot_trends_refresh=None,
        copilot_trends_latest_observation=None,
    )

    assert all(
        value is None
        for value in datasets.model_dump().values()
    )


def test_unknown_response_fields_rejected():

    data = make_run().model_dump()

    data["employee_email"] = (
        "example@example.invalid"
    )

    with pytest.raises(ValidationError):

        SyncRun.model_validate(data)


def test_serialized_sync_fields_are_restricted(
    authorized_client,
):

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 200

    payload = response.json()

    run = payload["sync_health"]["recent_runs"][0]

    assert set(run) == {
        "id",
        "period_code",
        "trigger_type",
        "execution_mode",
        "status",
        "started_at",
        "completed_at",
        "duration_seconds",
        "error_code",
    }


def test_computed_fields_are_serialized(
    authorized_client,
):

    response = authorized_client.get(
        ENDPOINT
    )

    assert response.status_code == 200

    health = response.json()["sync_health"]

    assert health["finished_live_count"] == 1

    assert health["success_rate_percent"] == 100.0