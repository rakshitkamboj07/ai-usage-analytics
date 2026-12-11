from logging.config import fileConfig

from alembic import context
from sqlalchemy import text

from app.db.base import Base
from app.db.session import engine
from app.models import *


config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def validate_database_target() -> None:
    if (
        engine.url.host not in ("localhost", "127.0.0.1")
        or engine.url.database != "ai_usage_analytics"
        or engine.url.username != "ai_usage_user"
        or engine.url.port != 5432
    ):
        raise RuntimeError(
            "Migration blocked: unexpected database target."
        )


def run_migrations_offline() -> None:
    validate_database_target()

    context.configure(
        url=engine.url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    validate_database_target()

    with engine.connect() as connection:

        database_name, database_user = connection.execute(
            text("SELECT current_database(), current_user")
        ).one()

        connection.rollback()

        if (
            database_name != "ai_usage_analytics"
            or database_user != "ai_usage_user"
        ):
            raise RuntimeError(
                "Migration blocked: incorrect database connection."
            )

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()