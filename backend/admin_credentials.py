"""
AI Usage Pulse
Local Preview Administrator Credential Management

Responsibilities:
- Secure administrator credential storage.
- Argon2id password hashing.
- Password complexity validation.
- Hidden password input.
- PostgreSQL credential storage.
- Administrator account creation.
- Credential storage verification.
"""

from __future__ import annotations

import argparse
import getpass
import re
import sys
import warnings

from argon2 import PasswordHasher, Type

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    func,
    inspect,
    select,
    text,
)

from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from pydantic import ValidationError


# ============================================================
# SECTION 01 - Password Hashing Configuration
# ============================================================

PASSWORD_HASHER = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
    type=Type.ID,
)


# ============================================================
# SECTION 02 - Password Security Policy
# ============================================================

MIN_PASSWORD_LENGTH = 8

MAX_PASSWORD_LENGTH = 128

USERNAME_PATTERN = re.compile(
    r"^[a-z0-9][a-z0-9._@-]{2,99}$"
)


# ============================================================
# SECTION 03 - Administrator Database Table
# ============================================================

metadata = MetaData()

admin_credentials = Table(
    "preview_admin_credentials",
    metadata,

    Column(
        "id",
        Integer,
        primary_key=True,
        autoincrement=True,
    ),

    Column(
        "username",
        String(100),
        nullable=False,
        unique=True,
    ),

    Column(
        "password_hash",
        Text,
        nullable=False,
    ),

    Column(
        "is_active",
        Boolean,
        nullable=False,
        server_default=text("true"),
    ),

    Column(
        "failed_attempts",
        Integer,
        nullable=False,
        server_default=text("0"),
    ),

    Column(
        "locked_until",
        DateTime(timezone=True),
        nullable=True,
    ),

    Column(
        "last_login_at",
        DateTime(timezone=True),
        nullable=True,
    ),

    Column(
        "password_changed_at",
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    ),

    Column(
        "created_at",
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    ),

    Column(
        "updated_at",
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    ),
)


# ============================================================
# SECTION 04 - Administrator Username Validation
# ============================================================

def validate_username(username: str) -> str:

    normalized = username.strip().lower()

    if not USERNAME_PATTERN.fullmatch(normalized):

        raise ValueError(
            "Username must contain 3 to 100 valid characters."
        )

    return normalized


# ============================================================
# SECTION 05 - Password Complexity Validation
# ============================================================

def validate_password(
    password: str,
    username: str,
) -> None:

    errors: list[str] = []

    # Minimum password length

    if len(password) < MIN_PASSWORD_LENGTH:

        errors.append(
            "Password must contain at least 8 characters."
        )

    # Maximum password length

    if len(password) > MAX_PASSWORD_LENGTH:

        errors.append(
            "Password cannot exceed 128 characters."
        )

    # Uppercase character

    if not re.search(r"[A-Z]", password):

        errors.append(
            "Password must contain at least one uppercase letter."
        )

    # Lowercase character

    if not re.search(r"[a-z]", password):

        errors.append(
            "Password must contain at least one lowercase letter."
        )

    # Numeric character

    if not re.search(r"[0-9]", password):

        errors.append(
            "Password must contain at least one number."
        )

    # Special character

    if not re.search(
        r"""[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]""",
        password,
    ):

        errors.append(
            "Password must contain at least one special character."
        )

    # Prevent username as password

    if password.casefold() == username.casefold():

        errors.append(
            "Password cannot be the same as the username."
        )

    # Return all validation failures together

    if errors:

        raise ValueError(
            "Password validation failed:\n- "
            + "\n- ".join(errors)
        )


# ============================================================
# SECTION 06 - Display Password Requirements
# ============================================================

def display_password_policy() -> None:

    print()
    print("================================================")
    print("ADMINISTRATOR PASSWORD REQUIREMENTS")
    print("================================================")
    print("Minimum length     : 8 characters")
    print("Maximum length     : 128 characters")
    print("Uppercase letter   : Required")
    print("Lowercase letter   : Required")
    print("Number             : Required")
    print("Special character  : Required")
    print("================================================")
    print()
    print("Password input will remain hidden.")
    print("Use a unique password.")
    print()


# ============================================================
# SECTION 07 - Secure Password Input
# ============================================================

def read_password(username: str) -> str:

    if not sys.stdin.isatty():

        raise ValueError(
            "An interactive terminal is required."
        )

    with warnings.catch_warnings():

        warnings.simplefilter(
            "error",
            getpass.GetPassWarning,
        )

        password = getpass.getpass(
            "Enter administrator password: "
        )

        validate_password(
            password,
            username,
        )

        confirmation = getpass.getpass(
            "Confirm administrator password: "
        )

    if password != confirmation:

        raise ValueError(
            "Passwords do not match."
        )

    return password


# ============================================================
# SECTION 08 - Secure Password Hash Generation
# ============================================================

def generate_password_hash(
    password: str,
) -> str:

    password_hash = PASSWORD_HASHER.hash(
        password
    )

    if not password_hash.startswith("$argon2id$"):

        raise RuntimeError(
            "Unexpected password hashing format."
        )

    if not PASSWORD_HASHER.verify(
        password_hash,
        password,
    ):

        raise RuntimeError(
            "Password hash validation failed."
        )

    return password_hash


# ============================================================
# SECTION 09 - Database Initialization
# ============================================================

def initialize_storage(db) -> None:

    connection = db.connection()

    if connection.dialect.name != "postgresql":

        raise RuntimeError(
            "PostgreSQL database is required."
        )

    admin_credentials.create(
        bind=connection,
        checkfirst=True,
    )

    db.commit()

    print()
    print("================================================")
    print("ADMINISTRATOR STORAGE INITIALIZED")
    print("================================================")
    print("Database: PostgreSQL")
    print("Table: preview_admin_credentials")
    print("Password hashing: Argon2id")
    print("Plaintext password storage: Disabled")
    print("================================================")


# ============================================================
# SECTION 10 - Administrator Storage Verification
# ============================================================

def verify_storage(db) -> None:

    connection = db.connection()

    if connection.dialect.name != "postgresql":

        raise RuntimeError(
            "PostgreSQL database is required."
        )

    inspector = inspect(connection)

    if not inspector.has_table(
        admin_credentials.name
    ):

        raise RuntimeError(
            "Administrator table is missing. Run init first."
        )

    existing_columns = {
        column["name"]
        for column in inspector.get_columns(
            admin_credentials.name
        )
    }

    required_columns = {
        column.name
        for column in admin_credentials.columns
    }

    missing_columns = (
        required_columns - existing_columns
    )

    if missing_columns:

        raise RuntimeError(
            "Administrator table structure is incomplete."
        )

    total_accounts = db.execute(
        select(func.count()).select_from(
            admin_credentials
        )
    ).scalar_one()

    active_accounts = db.execute(
        select(func.count())
        .select_from(admin_credentials)
        .where(
            admin_credentials.c.is_active.is_(True)
        )
    ).scalar_one()

    invalid_hashes = db.execute(
        select(func.count())
        .select_from(admin_credentials)
        .where(
            ~admin_credentials.c.password_hash.like(
                "$argon2id$%"
            )
        )
    ).scalar_one()

    print()
    print("================================================")
    print("ADMINISTRATOR STORAGE VALIDATION")
    print("================================================")
    print("PostgreSQL connection: PASS")
    print("Administrator table: PASS")
    print("Required columns: PASS")
    print("Total administrator accounts:", total_accounts)
    print("Active administrator accounts:", active_accounts)

    if invalid_hashes:

        raise RuntimeError(
            "Unexpected password hash format detected."
        )

    print("Stored hash format check: PASS")
    print("Credential values displayed: No")
    print("================================================")


# ============================================================
# SECTION 11 - Create Administrator Account
# ============================================================

def create_administrator(
    db,
    username: str,
) -> None:

    username = validate_username(username)

    existing_account = db.execute(
        select(admin_credentials.c.id)
        .where(
            admin_credentials.c.username == username
        )
    ).scalar_one_or_none()

    if existing_account is not None:

        raise ValueError(
            "Administrator account already exists."
        )

    db.rollback()

    print()
    print("================================================")
    print("CREATE ADMINISTRATOR ACCOUNT")
    print("================================================")
    print("Administrator username:", username)

    display_password_policy()

    password = read_password(username)

    try:

        password_hash = generate_password_hash(
            password
        )

    finally:

        del password

    db.execute(
        admin_credentials.insert().values(
            username=username,
            password_hash=password_hash,
            is_active=True,
            failed_attempts=0,
        )
    )

    db.commit()

    print()
    print("================================================")
    print("ADMINISTRATOR ACCOUNT CREATED SUCCESSFULLY")
    print("================================================")
    print("Username:", username)
    print("Password complexity validation: PASS")
    print("Password hashing: Argon2id")
    print("Account status: Active")
    print("Plaintext password stored: No")
    print("================================================")


# ============================================================
# SECTION 12 - Command Line Interface
# ============================================================

def build_parser() -> argparse.ArgumentParser:

    parser = argparse.ArgumentParser(
        description=(
            "AI Usage Pulse administrator credential management"
        )
    )

    commands = parser.add_subparsers(
        dest="command",
        required=True,
    )

    commands.add_parser(
        "init",
        help="Initialize administrator credential storage.",
    )

    commands.add_parser(
        "check",
        help="Verify administrator credential storage.",
    )

    create_command = commands.add_parser(
        "create",
        help="Create an administrator account.",
    )

    create_command.add_argument(
        "--username",
        default="admin",
        help="Administrator username.",
    )

    return parser


# ============================================================
# SECTION 13 - Main Execution
# ============================================================

def main() -> int:

    parser = build_parser()

    args = parser.parse_args()

    try:

        from app.core.config import settings

        if settings.ENVIRONMENT != "development":

            print(
                "This utility is restricted to development."
            )

            return 1

        from app.db.session import get_db

        dependency = get_db()

        db = next(dependency)

        try:

            engine = db.get_bind()

            if engine.echo:

                raise RuntimeError(
                    "Disable SQLAlchemy SQL echo before "
                    "managing credentials."
                )

            if db.connection().dialect.name != "postgresql":

                raise RuntimeError(
                    "PostgreSQL database is required."
                )

            if args.command == "init":

                initialize_storage(db)

                verify_storage(db)

            elif args.command == "check":

                verify_storage(db)

            elif args.command == "create":

                verify_storage(db)

                create_administrator(
                    db,
                    args.username,
                )

            return 0

        except Exception:

            db.rollback()

            raise

        finally:

            dependency.close()

    except ValidationError as error:

        print("Backend configuration validation failed.")

        for item in error.errors():

            print("Reason:", item["msg"])

        return 1

    except IntegrityError:

        print(
            "Administrator account could not be created. "
            "Check for duplicate usernames."
        )

        return 1

    except SQLAlchemyError:

        print(
            "Administrator database operation failed. "
            "Check database connectivity and permissions."
        )

        return 1

    except getpass.GetPassWarning:

        print(
            "Secure hidden password input is unavailable."
        )

        return 1

    except (ValueError, RuntimeError) as error:

        print("Error:", str(error))

        return 1

    except (KeyboardInterrupt, EOFError):

        print("\nOperation cancelled.")

        return 1

    except Exception as error:

        print(
            "Credential management failed:",
            type(error).__name__,
        )

        return 1


if __name__ == "__main__":

    raise SystemExit(main())