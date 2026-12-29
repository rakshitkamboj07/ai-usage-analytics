import os

from logging.config import fileConfig

from alembic import context
from sqlalchemy import text

from app.core.config import settings
from app.db.base import Base
from app.db.session import engine
from app.models import *


# ============================================================
# SECTION 01 - Alembic Configuration
# ============================================================

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)


# ============================================================
# SECTION 02 - SQLAlchemy Model Metadata
# ============================================================

target_metadata = Base.metadata

# ============================================================
# Independently managed local preview credentials
# ============================================================

def include_migration_object(
    obj,
    name,
    type_,
    reflected,
    compare_to,
):

    if (
        type_ == "table"
        and name == "preview_admin_credentials"
        and reflected
        and compare_to is None
    ):

        return False

    return True




# ============================================================
# SECTION 03 - Approved Local Database Targets
# ============================================================

ALLOWED_HOSTS = (
    "localhost",
    "127.0.0.1",
)

ALLOWED_PORT = 5432

DEFAULT_DATABASE_TARGET = (
    "ai_usage_analytics",
    "ai_usage_user",
)


# ============================================================
# SECTION 04 - Resolve Expected Database Target
# ============================================================

def expected_database_target() -> tuple[str, str]:

    target = os.getenv(
        "ALEMBIC_LOCAL_TARGET",
        "default",
    )

    if target == "default":
        return DEFAULT_DATABASE_TARGET

    if (
        target == "ai_analytics"
        and settings.ENVIRONMENT == "development"
    ):
        return (
            "ai_analytics",
            "postgres",
        )

    raise RuntimeError(
        "Migration blocked: unapproved database target."
    )


# ============================================================
# SECTION 05 - Database Target Validation
# ============================================================

def validate_database_target() -> None:

    expected_database, expected_user = (
        expected_database_target()
    )

    if engine.url.get_backend_name() != "postgresql":
        raise RuntimeError(
            "Migration blocked: PostgreSQL is required."
        )

    if engine.url.host not in ALLOWED_HOSTS:
        raise RuntimeError(
            "Migration blocked: unexpected database host."
        )

    if engine.url.port != ALLOWED_PORT:
        raise RuntimeError(
            "Migration blocked: unexpected database port."
        )

    if engine.url.database != expected_database:
        raise RuntimeError(
            "Migration blocked: unexpected database name."
        )

    if engine.url.username != expected_user:
        raise RuntimeError(
            "Migration blocked: unexpected database user."
        )


# ============================================================
# SECTION 06 - Offline Database Migrations
# ============================================================

def run_migrations_offline() -> None:

    validate_database_target()

    context.configure(
        url=engine.url,
        target_metadata=target_metadata,
        include_object=include_migration_object,
        literal_binds=True,
        dialect_opts={
            "paramstyle": "named",
        },
    )

    with context.begin_transaction():
        context.run_migrations()


# ============================================================
# SECTION 07 - Online Database Migrations
# ============================================================

def run_migrations_online() -> None:

    validate_database_target()

    expected_database, expected_user = (
        expected_database_target()
    )

    with engine.connect() as connection:

        database_name, database_user = (
            connection.execute(
                text(
                    "SELECT current_database(), current_user"
                )
            ).one()
        )

        connection.rollback()

        if database_name != expected_database:
            raise RuntimeError(
                "Migration blocked: incorrect connected database."
            )

        if database_user != expected_user:
            raise RuntimeError(
                "Migration blocked: incorrect connected user."
            )

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=include_migration_object,
        )

        with context.begin_transaction():
            context.run_migrations()


# ============================================================
# SECTION 08 - Migration Execution
# ============================================================

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()