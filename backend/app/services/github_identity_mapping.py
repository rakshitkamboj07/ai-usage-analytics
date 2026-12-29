"""
GitHub Copilot to Microsoft Entra identity mapping.

Responsibilities:

- Validate approved GitHub-to-Entra identity mappings
- Resolve Microsoft employee display names
- Resolve existing department identifiers
- Exclude disabled accounts and guests
- Prevent duplicate identity assignments
- Support authorized employee analytics

GitHub usernames are never used to infer
Microsoft employee identities.

This module performs no database writes and
does not modify Microsoft Graph or GitHub.
"""

from __future__ import annotations

import csv

from dataclasses import dataclass

from pathlib import Path

from typing import (
    Any,
    Iterable,
    Mapping,
)

from uuid import UUID

from app.services.github_copilot_users import (
    VerifiedEmployeeIdentity,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

MAX_IDENTITY_MAPPINGS = 100_000

MAX_DIRECTORY_USERS = 500_000

MAX_MAPPING_FILE_SIZE = (
    10 * 1024 * 1024
)

MAX_TEXT_LENGTH = 255

EXPECTED_CSV_COLUMNS = {

    "github_user_id",

    "entra_object_id",

    "github_enterprise",

    "entra_tenant_id",

}


# ============================================================
# SECTION 02 - Mapping Exceptions
# ============================================================

class GitHubIdentityError(RuntimeError):

    """
    Safe identity mapping exception.

    Error messages must not expose employee details.
    """


# ============================================================
# SECTION 03 - Validation Helpers
# ============================================================

def _positive_id(

    value: Any,

    field: str,

) -> int:

    if (
        type(value) is not int
        or value <= 0
    ):

        raise GitHubIdentityError(
            f"Invalid {field}."
        )

    return value


def _required_text(

    value: Any,

    field: str,

) -> str:

    if not isinstance(value, str):

        raise GitHubIdentityError(
            f"Invalid {field}."
        )

    result = value.strip()

    if (
        not result
        or len(result) > MAX_TEXT_LENGTH
        or any(
            ord(character) < 32
            for character in result
        )
    ):

        raise GitHubIdentityError(
            f"Invalid {field}."
        )

    return result


def _uuid(

    value: Any,

    field: str,

) -> str:

    try:

        if not isinstance(value, str):
            raise ValueError

        parsed = UUID(value.strip())

        if parsed.int == 0:
            raise ValueError

        return str(parsed)

    except (
        TypeError,
        ValueError,
        AttributeError,
    ):

        raise GitHubIdentityError(
            f"Invalid {field}."
        ) from None


def _normalize_department(

    value: str,

) -> str:

    return " ".join(
        value.strip().casefold().split()
    )


def _normalize_enterprise(

    value: Any,

) -> str:

    return _required_text(
        value,
        "GitHub enterprise",
    ).casefold()


# ============================================================
# SECTION 04 - Approved Identity Link
# ============================================================

@dataclass(frozen=True, slots=True)
class ApprovedGitHubIdentityLink:

    """
    A mapping received from a trusted organizational
    identity source.
    """

    github_user_id: int

    entra_object_id: str

    github_enterprise: str

    entra_tenant_id: str

    def __post_init__(self) -> None:

        _positive_id(

            self.github_user_id,

            "GitHub user ID",

        )

        object.__setattr__(

            self,

            "entra_object_id",

            _uuid(
                self.entra_object_id,
                "Microsoft Entra Object ID",
            ),

        )

        object.__setattr__(

            self,

            "entra_tenant_id",

            _uuid(
                self.entra_tenant_id,
                "Microsoft Entra tenant ID",
            ),

        )

        object.__setattr__(

            self,

            "github_enterprise",

            _normalize_enterprise(
                self.github_enterprise
            ),

        )


# ============================================================
# SECTION 05 - Identity Mapping Statistics
# ============================================================

@dataclass(frozen=True, slots=True)
class IdentityMappingStatistics:

    github_developers: int

    approved_links: int

    matched_employees: int

    unmapped_employees: int

    employees_with_department: int

    employees_without_department: int

    missing_approved_links: int

    missing_directory_accounts: int

    disabled_accounts: int

    guest_accounts: int

    invalid_directory_accounts: int

    unknown_departments: int

    @property
    def mapping_percentage(
        self,
    ) -> float | None:

        if self.github_developers == 0:
            return None

        return round(

            (
                self.matched_employees
                / self.github_developers
            ) * 100,

            2,

        )

    def as_dict(
        self,
    ) -> dict[str, Any]:

        return {

            "github_developers":
                self.github_developers,

            "approved_links":
                self.approved_links,

            "matched_employees":
                self.matched_employees,

            "unmapped_employees":
                self.unmapped_employees,

            "employees_with_department":
                self.employees_with_department,

            "employees_without_department":
                self.employees_without_department,

            "missing_approved_links":
                self.missing_approved_links,

            "missing_directory_accounts":
                self.missing_directory_accounts,

            "disabled_accounts":
                self.disabled_accounts,

            "guest_accounts":
                self.guest_accounts,

            "invalid_directory_accounts":
                self.invalid_directory_accounts,

            "unknown_departments":
                self.unknown_departments,

            "mapping_percentage":
                self.mapping_percentage,

        }


# ============================================================
# SECTION 06 - Identity Mapping Result
# ============================================================

@dataclass(frozen=True, slots=True)
class GitHubIdentityMappingResult:

    identities: dict[
        int,
        VerifiedEmployeeIdentity,
    ]

    statistics: IdentityMappingStatistics


# ============================================================
# SECTION 07 - Approved Mapping Validation
# ============================================================

def validate_identity_links(

    links: Iterable[
        ApprovedGitHubIdentityLink
    ],

    *,

    github_enterprise: str,

    entra_tenant_id: str,

) -> dict[int, ApprovedGitHubIdentityLink]:

    expected_enterprise = (
        _normalize_enterprise(
            github_enterprise
        )
    )

    expected_tenant = _uuid(

        entra_tenant_id,

        "expected tenant ID",

    )

    github_index: dict[

        int,

        ApprovedGitHubIdentityLink,

    ] = {}

    directory_ids: set[str] = set()

    for index, link in enumerate(
        links,
        start=1,
    ):

        if index > MAX_IDENTITY_MAPPINGS:

            raise GitHubIdentityError(
                "Identity mapping limit exceeded."
            )

        if not isinstance(
            link,
            ApprovedGitHubIdentityLink,
        ):

            raise GitHubIdentityError(
                "Unverified identity mapping record."
            )

        if (
            link.github_enterprise
            != expected_enterprise
        ):

            raise GitHubIdentityError(
                "GitHub enterprise mismatch."
            )

        if (
            link.entra_tenant_id
            != expected_tenant
        ):

            raise GitHubIdentityError(
                "Microsoft Entra tenant mismatch."
            )

        if link.github_user_id in github_index:

            raise GitHubIdentityError(
                "Duplicate GitHub identity mapping."
            )

        if link.entra_object_id in directory_ids:

            raise GitHubIdentityError(
                "Duplicate Microsoft employee mapping."
            )

        github_index[
            link.github_user_id
        ] = link

        directory_ids.add(
            link.entra_object_id
        )

    return github_index


# ============================================================
# SECTION 08 - Approved CSV Mapping Loader
# ============================================================

def load_identity_mapping_csv(

    path: Path,

    *,

    github_enterprise: str,

    entra_tenant_id: str,

) -> list[ApprovedGitHubIdentityLink]:

    """
    Load a trusted mapping file supplied by IT.

    The caller must provide a controlled backend
    file path.

    Never accept this path directly from an
    incoming API request.
    """

    if not isinstance(path, Path):

        raise GitHubIdentityError(
            "Invalid identity mapping path."
        )

    if path.suffix.casefold() != ".csv":

        raise GitHubIdentityError(
            "Expected a CSV identity mapping file."
        )

    if (
        not path.is_file()
        or path.is_symlink()
    ):

        raise GitHubIdentityError(
            "Identity mapping file unavailable."
        )

    try:

        file_size = path.stat().st_size

        if (
            file_size <= 0
            or file_size > MAX_MAPPING_FILE_SIZE
        ):

            raise GitHubIdentityError(
                "Invalid identity mapping file size."
            )

        links: list[
            ApprovedGitHubIdentityLink
        ] = []

        with path.open(

            "r",

            encoding="utf-8-sig",

            newline="",

        ) as file:

            reader = csv.DictReader(file)

            if (
                reader.fieldnames is None
                or len(reader.fieldnames)
                != len(EXPECTED_CSV_COLUMNS)
                or set(reader.fieldnames)
                != EXPECTED_CSV_COLUMNS
            ):

                raise GitHubIdentityError(
                    "Invalid identity mapping columns."
                )

            for index, row in enumerate(
                reader,
                start=1,
            ):

                if index > MAX_IDENTITY_MAPPINGS:

                    raise GitHubIdentityError(
                        "Identity mapping file limit exceeded."
                    )

                if (
                    None in row
                    or any(
                        value is None
                        for value in row.values()
                    )
                ):

                    raise GitHubIdentityError(
                        "Incomplete identity mapping record."
                    )

                raw_id = row[
                    "github_user_id"
                ].strip()

                if (
                    not raw_id.isascii()
                    or not raw_id.isdecimal()
                    or len(raw_id) > 20
                ):

                    raise GitHubIdentityError(
                        "Invalid GitHub user ID."
                    )

                links.append(

                    ApprovedGitHubIdentityLink(

                        github_user_id=int(
                            raw_id
                        ),

                        entra_object_id=row[
                            "entra_object_id"
                        ],

                        github_enterprise=row[
                            "github_enterprise"
                        ],

                        entra_tenant_id=row[
                            "entra_tenant_id"
                        ],

                    )

                )

    except (
        OSError,
        UnicodeError,
        csv.Error,
    ):

        raise GitHubIdentityError(
            "Unable to read identity mapping file."
        ) from None

    validate_identity_links(

        links,

        github_enterprise=github_enterprise,

        entra_tenant_id=entra_tenant_id,

    )

    return links


# ============================================================
# SECTION 09 - Department Directory Index
# ============================================================

def build_department_index(

    departments: Iterable[
        Mapping[str, Any]
    ],

) -> dict[str, tuple[int, str]]:

    """
    Resolve departments against existing database
    department identifiers.

    No department records are created.
    """

    result: dict[

        str,

        tuple[int, str],

    ] = {}

    department_ids: set[int] = set()

    for department in departments:

        if not isinstance(
            department,
            Mapping,
        ):

            raise GitHubIdentityError(
                "Invalid department directory record."
            )

        department_id = _positive_id(

            department.get("id"),

            "department ID",

        )

        department_name = _required_text(

            department.get("name"),

            "department name",

        )

        normalized = _normalize_department(
            department_name
        )

        if normalized in result:

            raise GitHubIdentityError(
                "Ambiguous department name."
            )

        if department_id in department_ids:

            raise GitHubIdentityError(
                "Duplicate department identifier."
            )

        result[normalized] = (

            department_id,

            department_name,

        )

        department_ids.add(
            department_id
        )

    return result


# ============================================================
# SECTION 10 - Microsoft Graph Directory Index
# ============================================================

def build_directory_index(

    directory_users: Iterable[
        Mapping[str, Any]
    ],

    *,

    required_object_ids: set[str],

) -> dict[str, Mapping[str, Any]]:

    """
    Retain only directory accounts needed for
    the approved GitHub identity mappings.

    Expected Graph properties:

    - id
    - displayName
    - department
    - accountEnabled
    - userType
    """

    result: dict[

        str,

        Mapping[str, Any],

    ] = {}

    if not required_object_ids:
        return result

    for index, user in enumerate(
        directory_users,
        start=1,
    ):

        if index > MAX_DIRECTORY_USERS:

            raise GitHubIdentityError(
                "Directory processing limit exceeded."
            )

        if not isinstance(user, Mapping):

            raise GitHubIdentityError(
                "Invalid Microsoft directory record."
            )

        raw_id = user.get("id")

        if raw_id is None:
            continue

        object_id = _uuid(

            raw_id,

            "directory Object ID",

        )

        if object_id not in required_object_ids:
            continue

        if object_id in result:

            raise GitHubIdentityError(
                "Duplicate Microsoft directory account."
            )

        result[object_id] = {

            "id": object_id,

            "displayName": user.get(
                "displayName"
            ),

            "department": user.get(
                "department"
            ),

            "accountEnabled": user.get(
                "accountEnabled"
            ),

            "userType": user.get(
                "userType"
            ),

        }

    return result


# ============================================================
# SECTION 11 - Main Identity Mapping Service
# ============================================================

def resolve_github_employee_identities(

    *,

    github_user_ids: Iterable[int],

    approved_links: Iterable[
        ApprovedGitHubIdentityLink
    ],

    directory_users: Iterable[
        Mapping[str, Any]
    ],

    departments: Iterable[
        Mapping[str, Any]
    ],

    github_enterprise: str,

    entra_tenant_id: str,

) -> GitHubIdentityMappingResult:

    """
    Resolve approved GitHub developer identities
    against Microsoft Entra directory accounts.

    Directory users must originate from the
    authenticated Graph client for the expected tenant.
    """

    github_ids: set[int] = set()

    for github_id in github_user_ids:

        github_ids.add(

            _positive_id(
                github_id,
                "GitHub user ID",
            )

        )

        if len(github_ids) > MAX_IDENTITY_MAPPINGS:

            raise GitHubIdentityError(
                "Developer identity limit exceeded."
            )

    links = validate_identity_links(

        approved_links,

        github_enterprise=github_enterprise,

        entra_tenant_id=entra_tenant_id,

    )

    relevant_links = {

        github_id: link

        for github_id, link in links.items()

        if github_id in github_ids

    }

    required_object_ids = {

        link.entra_object_id

        for link in relevant_links.values()

    }

    directory = build_directory_index(

        directory_users,

        required_object_ids=required_object_ids,

    )

    department_index = build_department_index(
        departments
    )

    identities: dict[

        int,

        VerifiedEmployeeIdentity,

    ] = {}

    missing_links = 0

    missing_accounts = 0

    disabled_accounts = 0

    guest_accounts = 0

    invalid_accounts = 0

    unknown_departments = 0

    with_department = 0

    without_department = 0

    for github_id in sorted(github_ids):

        link = relevant_links.get(
            github_id
        )

        if link is None:

            missing_links += 1

            continue

        user = directory.get(
            link.entra_object_id
        )

        if user is None:

            missing_accounts += 1

            continue

        # ----------------------------------------------------
        # Account status validation
        # ----------------------------------------------------

        enabled = user.get(
            "accountEnabled"
        )

        if enabled is False:

            disabled_accounts += 1

            continue

        if enabled is not True:

            invalid_accounts += 1

            continue

        account_type = user.get(
            "userType"
        )

        if not isinstance(account_type, str):

            invalid_accounts += 1

            continue

        account_type = (
            account_type.strip().casefold()
        )

        if account_type == "guest":

            guest_accounts += 1

            continue

        if account_type != "member":

            invalid_accounts += 1

            continue

        # ----------------------------------------------------
        # Employee display name
        # ----------------------------------------------------

        try:

            employee_name = _required_text(

                user.get("displayName"),

                "employee display name",

            )

        except GitHubIdentityError:

            invalid_accounts += 1

            continue

        # ----------------------------------------------------
        # Department resolution
        # ----------------------------------------------------

        department_id: int | None = None

        department_name: str | None = None

        raw_department = user.get(
            "department"
        )

        if (
            isinstance(raw_department, str)
            and raw_department.strip()
        ):

            normalized_department = (
                _normalize_department(
                    raw_department
                )
            )

            matched_department = (
                department_index.get(
                    normalized_department
                )
            )

            if matched_department is not None:

                department_id = (
                    matched_department[0]
                )

                department_name = (
                    matched_department[1]
                )

                with_department += 1

            else:

                unknown_departments += 1

                without_department += 1

        else:

            without_department += 1

        # ----------------------------------------------------
        # Build verified employee identity
        # ----------------------------------------------------

        identities[github_id] = (

            VerifiedEmployeeIdentity(

                github_user_id=github_id,

                employee_id=link.entra_object_id,

                employee_name=employee_name,

                department_id=department_id,

                department_name=department_name,

            )

        )

    statistics = IdentityMappingStatistics(

        github_developers=len(github_ids),

        approved_links=len(relevant_links),

        matched_employees=len(identities),

        unmapped_employees=(
            len(github_ids) - len(identities)
        ),

        employees_with_department=(
            with_department
        ),

        employees_without_department=(
            without_department
        ),

        missing_approved_links=missing_links,

        missing_directory_accounts=(
            missing_accounts
        ),

        disabled_accounts=disabled_accounts,

        guest_accounts=guest_accounts,

        invalid_directory_accounts=(
            invalid_accounts
        ),

        unknown_departments=(
            unknown_departments
        ),

    )

    return GitHubIdentityMappingResult(

        identities=identities,

        statistics=statistics,

    )


# ============================================================
# SECTION 12 - GitHub Developer ID Collection
# ============================================================

def collect_github_user_ids(

    *,

    inventory: Mapping[str, Any],

    usage_records: Iterable[
        Mapping[str, Any]
    ],

) -> set[int]:

    """
    Collect unique GitHub developer identifiers
    from license assignments and usage records.

    If usage_records is a generator, this function
    consumes it.
    """

    if not isinstance(inventory, Mapping):

        raise GitHubIdentityError(
            "Invalid GitHub license inventory."
        )

    seats = inventory.get("seats")

    if not isinstance(seats, list):

        raise GitHubIdentityError(
            "Invalid GitHub license collection."
        )

    result: set[int] = set()

    for seat in seats:

        if not isinstance(seat, Mapping):

            raise GitHubIdentityError(
                "Invalid GitHub license record."
            )

        result.add(

            _positive_id(

                seat.get("github_user_id"),

                "GitHub license user ID",

            )

        )

        if len(result) > MAX_IDENTITY_MAPPINGS:

            raise GitHubIdentityError(
                "Developer identity limit exceeded."
            )

    for record in usage_records:

        if not isinstance(record, Mapping):

            raise GitHubIdentityError(
                "Invalid GitHub usage record."
            )

        result.add(

            _positive_id(

                record.get("github_user_id"),

                "GitHub usage user ID",

            )

        )

        if len(result) > MAX_IDENTITY_MAPPINGS:

            raise GitHubIdentityError(
                "Developer identity limit exceeded."
            )

    return result