
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

from app.core.config import settings


DATABASE_URL = URL.create(
    drivername="postgresql+psycopg",
    username=settings.DB_USER,
    password=settings.DB_PASSWORD,
    host=settings.DB_HOST,
    port=int(settings.DB_PORT),
    database=settings.DB_NAME,
)


_statement_timeout_ms = (
    settings.DB_STATEMENT_TIMEOUT_SECONDS * 1000
)

_lock_timeout_ms = (
    settings.DB_LOCK_TIMEOUT_SECONDS * 1000
)


engine = create_engine(
    DATABASE_URL,

    # Prevent SQL and parameter exposure.
    echo=False,
    hide_parameters=True,

    # Validate pooled connections before reuse.
    pool_pre_ping=True,

    # Bound connection pool waiting.
    pool_timeout=settings.DB_POOL_TIMEOUT_SECONDS,

    # PostgreSQL connection-level safeguards.
    connect_args={
        "connect_timeout": (
            settings.DB_CONNECT_TIMEOUT_SECONDS
        ),

        "options": (
            f"-c statement_timeout={_statement_timeout_ms} "
            f"-c lock_timeout={_lock_timeout_ms}"
        ),
    },
)


SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db():

    db = SessionLocal()

    try:

        yield db

    finally:

        db.close()
