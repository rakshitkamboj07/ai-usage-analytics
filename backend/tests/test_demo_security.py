
from unittest.mock import Mock

import pytest
from sqlalchemy.engine import make_url

from app.core.config import settings
from app.services.demo_data import seed_demo_data
from app.scripts import seed_demo_data as seed_command


@pytest.fixture
def demo_enabled(monkeypatch):
    monkeypatch.setattr(
        settings, "ENVIRONMENT", "development"
    )
    monkeypatch.setattr(
        settings, "DEMO_DATA_ENABLED", True
    )


@pytest.mark.parametrize(
    "environment",
    [
        "production",
        "prod",
        "staging",
        "testing",
        "qa",
        "",
        "unknown",
        " PRODUCTION ",
    ],
)
def test_demo_service_blocks_non_development(
    demo_enabled,
    monkeypatch,
    environment,
):
    monkeypatch.setattr(
        settings, "ENVIRONMENT", environment
    )

    db = Mock()

    with pytest.raises(
        RuntimeError,
        match="cannot be seeded",
    ):
        seed_demo_data(db)

    assert not db.mock_calls


def test_demo_service_disabled_by_default(
    demo_enabled,
    monkeypatch,
):
    monkeypatch.setattr(
        settings, "DEMO_DATA_ENABLED", False
    )

    db = Mock()

    with pytest.raises(
        RuntimeError,
        match="generation is disabled",
    ):
        seed_demo_data(db)

    assert not db.mock_calls


def test_demo_script_disabled(
    demo_enabled,
    monkeypatch,
):
    monkeypatch.setattr(
        settings, "DEMO_DATA_ENABLED", False
    )

    session_factory = Mock()

    monkeypatch.setattr(
        seed_command,
        "SessionLocal",
        session_factory,
    )

    with pytest.raises(
        RuntimeError,
        match="generation is disabled",
    ):
        seed_command.main()

    session_factory.begin.assert_not_called()


@pytest.mark.parametrize(
    "database_url",
    [
        "postgresql+psycopg://localhost/ai_usage_analytics",
        "postgresql+psycopg://localhost/ai_usage_analytics_test",
        "postgresql+psycopg://remote.example.test/ai_usage_analytics_demo",
        "postgresql+psycopg://localhost/ai_usage_analytics_demo?host=remote.example.test",
        "postgresql+psycopg:///ai_usage_analytics_demo",
    ],
)
def test_demo_rejects_unapproved_database(
    demo_enabled,
    database_url,
):
    db = Mock()
    bind = db.get_bind.return_value

    bind.dialect.name = "postgresql"
    bind.engine.url = make_url(database_url)

    with pytest.raises(
        RuntimeError,
        match="isolated local demo database",
    ):
        seed_demo_data(db)

    db.scalar.assert_not_called()
    db.add.assert_not_called()
    db.add_all.assert_not_called()
    db.flush.assert_not_called()


def test_demo_rejects_non_postgresql(
    demo_enabled,
):
    db = Mock()

    db.get_bind.return_value.dialect.name = "sqlite"

    with pytest.raises(
        RuntimeError,
        match="dedicated PostgreSQL database",
    ):
        seed_demo_data(db)

    db.scalar.assert_not_called()
    db.add_all.assert_not_called()


def test_demo_rejects_database_identity_mismatch(
    demo_enabled,
):
    db = Mock()
    bind = db.get_bind.return_value

    bind.dialect.name = "postgresql"
    bind.engine.url = make_url(
        "postgresql+psycopg://localhost/"
        "ai_usage_analytics_demo"
    )

    db.scalar.return_value = "ai_usage_analytics"

    with pytest.raises(
        RuntimeError,
        match="identity verification failed",
    ):
        seed_demo_data(db)

    db.scalar.assert_called_once()
    db.add.assert_not_called()
    db.add_all.assert_not_called()
    db.flush.assert_not_called()


@pytest.mark.parametrize(
    "host",
    ["localhost", "127.0.0.1", "[::1]"],
)
def test_demo_accepts_approved_database(
    demo_enabled,
    host,
):
    db = Mock()
    bind = db.get_bind.return_value

    bind.dialect.name = "postgresql"
    bind.engine.url = make_url(
        f"postgresql+psycopg://{host}/"
        "ai_usage_analytics_demo"
    )

    db.scalar.side_effect = [
        "ai_usage_analytics_demo",
        1,
    ]

    result = seed_demo_data(db)

    assert result == 0
    assert db.scalar.call_count == 2

    db.add.assert_not_called()
    db.add_all.assert_not_called()
    db.flush.assert_not_called()
