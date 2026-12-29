"""
Cost Centres analytics service.

Provides:
- Department license summaries
- Authorized employee directory
- Microsoft 365 Copilot license status
- Teams Premium license status
- Employee Copilot usage activity

Read-only implementation.
"""

from collections import Counter, defaultdict
from datetime import date

from app.services.employee_directory_cache import (
    EmployeeDirectoryCache,
)

from app.schemas.cost_centres import (
    CostCentresOverview,
    DepartmentEmployees,
    DepartmentSummary,
    EmployeeUsage,
    Period,
    ProductAssignment,
)


# ============================================================
# SECTION 01 - Normalization Helpers
# ============================================================


def _key(value):

    if not isinstance(value, str):
        return ""

    return " ".join(value.split()).lower()


def _number(value, limit):

    value_string = str(value).strip()

    if (
        value_string.isascii()
        and value_string.isdecimal()
        and len(value_string) <= 16
    ):

        number = int(value_string)

        if number <= limit:
            return number

    return None


def _date(value):

    try:

        return date.fromisoformat(
            str(value).strip()
        )

    except ValueError:

        return None


# ============================================================
# SECTION 02 - Department Overview
# ============================================================


def get_cost_centres(
    db,
    *,
    period: Period = "D90",
    detailed=False,
):

    from app.services.dashboard import (
        get_department_license_breakdown,
        get_department_license_detail,
    )

    report = (
        get_department_license_detail(db)
        if detailed is True
        else get_department_license_breakdown(db)
    )

    groups = {}

    dates = set()

    for row in report.departments:

        dates.add(row.snapshot_date)

        department = groups.setdefault(
            row.department_id,
            DepartmentSummary(
                department_id=row.department_id,
                department=row.department,
                directory_users=row.directory_users,
            ),
        )

        if (
            department.directory_users
            != row.directory_users
            or department.department
            != row.department.strip()
        ):

            raise ValueError(
                "Inconsistent department records"
            )

        department.products.append(
            ProductAssignment(
                tool_id=row.tool_id,
                tool_name=row.tool_name,
                product_category=row.product_category,
                assigned_seats=row.assigned_seats,
            )
        )

    if len(dates) > 1:

        raise ValueError(
            "Mixed license snapshot dates"
        )

    return CostCentresOverview(
        period_code=period,

        snapshot_date=next(
            iter(dates),
            None,
        ),

        departments=[
            department.model_dump()
            for department in sorted(
                groups.values(),
                key=lambda item: item.department.casefold(),
            )
        ],

        source_limitations=[
            *report.source_limitations,

            "Counts cover visible directory accounts. "
            "Activity and costs are unavailable here.",
        ],
    )


# ============================================================
# SECTION 03 - Authorized Employee Directory
# ============================================================


def get_department_employees(
    db,
    client,
    department_id: int,
    *,
    cache: EmployeeDirectoryCache | None = None,
    employee_id: str | None = None,
    allowed_department_ids: frozenset[int],
    period: Period = "D90",
):

    # Authorized department IDs must be supplied
    # by the authenticated backend access policy.

    if department_id not in allowed_department_ids:

        raise PermissionError(
            "Department access denied"
        )

    if period not in (
        "D7",
        "D28",
        "D90",
    ):

        raise ValueError(
            "Unsupported reporting period"
        )

    overview = get_cost_centres(
        db,
        period=period,
        detailed=True,
    )

    names = {
        department.department_id:
        _key(department.department)

        for department in overview.departments
    }

    name = names.get(department_id)

    if (
        not name
        or list(names.values()).count(name) != 1
    ):

        raise PermissionError(
            "Department unavailable or ambiguous"
        )

    # ========================================================
    # SECTION 04 - Microsoft Graph Directory
    # ========================================================

    if cache is not None:
        users = cache.users(client)
    else:
        users = client._get_collection(
            "/users",
            params={
                "$select": (
                    "id,displayName,userPrincipalName,"
                    "department,assignedLicenses,"
                    "accountEnabled,userType"
                ),
                "$top": "999",
            },
        )

    if cache is not None:
        skus = cache.skus(client)
    else:
        skus = client.get_subscribed_skus()

    if cache is not None:
        report = cache.report(client, period)
    else:
        report = client.get_copilot_usage_report(
            period
        )

    # ========================================================
    # SECTION 05 - Employee Identity Matching
    # ========================================================

    counts = Counter(
        _key(user.get("userPrincipalName"))
        for user in users
    )

    index = defaultdict(list)

    dates = set()

    days = int(period[1:])

    for row in report:

        if _key(
            row.get("Report Period")
        ) not in (
            str(days),
            period.lower(),
        ):

            raise ValueError(
                "Unexpected report period"
            )

        refresh = _date(
            row.get("Report Refresh Date")
        )

        if not refresh:

            raise ValueError(
                "Invalid report date"
            )

        dates.add(refresh)

        index[
            _key(
                row.get("User Principal Name")
            )
        ].append(row)

    if len(dates) > 1:

        raise ValueError(
            "Mixed Copilot report dates"
        )

    refresh = next(
        iter(dates),
        None,
    )

    # ========================================================
    # SECTION 06 - Premium License Identification
    # ========================================================

    def sku_ids(*products):

        return {
            _key(sku.get("skuId"))

            for sku in skus

            if _key(
                sku.get("skuPartNumber")
            ) in products

        } - {""}

    copilot = sku_ids(
        "microsoft_365_copilot"
    )

    teams = sku_ids(
        "microsoft_teams_premium",
        "teams_premium_(for_departments)",
    )

    # ========================================================
    # SECTION 07 - Employee Activity Mapping
    # ========================================================

    employees = []

    for user in users:


        # Restrict profile requests to the selected employee.
        # Existing department and account checks still apply.

        if (
            employee_id is not None
            and user.get("id") != employee_id
        ):
            continue

        if _key(
            user.get("department")
        ) != name:

            continue

        if (
            user.get("accountEnabled") is not True
            or _key(user.get("userType")) != "member"
        ):

            continue

        upn = _key(
            user.get("userPrincipalName")
        )

        matches = index.get(upn, [])

        row = (
            matches[0]

            if (
                upn
                and counts[upn] == 1
                and len(matches) == 1
            )

            else {}
        )

        licenses = user.get(
            "assignedLicenses"
        )

        assigned = None

        if (
            isinstance(licenses, list)
            and all(
                isinstance(item, dict)
                and _key(item.get("skuId"))

                for item in licenses
            )
        ):

            assigned = {
                _key(item["skuId"])
                for item in licenses
            }

        employee = EmployeeUsage(
            employee_id=(
                user["id"].strip()
                if (
                    isinstance(user.get("id"), str)
                    and user["id"].strip()
                    and len(user["id"].strip()) <= 128
                    and not any(
                        character.isspace()
                        for character in user["id"].strip()
                    )
                )
                else None
            ),


            display_name=(
                user.get("displayName") or ""
            ).strip() or None,

            copilot_paid=(
                bool(assigned & copilot)

                if assigned is not None and copilot

                else None
            ),

            teams_premium=(
                bool(assigned & teams)

                if assigned is not None and teams

                else None
            ),

            active_days=_number(
                row.get(
                    "Active Usage Days for All Apps"
                ),
                days,
            ),

            prompts_all_apps=_number(
                row.get(
                    "Prompts submitted for All Apps"
                ),
                2**53 - 1,
            ),

            last_activity_date=_date(
                row.get("Last Activity Date")
            ),
        )

        employees.append(employee)

    # ========================================================
    # SECTION 08 - Final Employee Response
    # ========================================================

    return DepartmentEmployees(

        department_id=department_id,

        period_code=period,

        report_refresh_date=refresh,

        employees=sorted(
            employees,
            key=lambda employee: _key(
                employee.display_name
            ),
        ),

        source_limitations=[

            "Enabled directory members may differ "
            "from the HR roster.",

            "Licenses are current. Activity comes "
            "from the selected Copilot report.",

            "Unmatched or ambiguous activity "
            "stays unavailable.",
        ],
    )
# ============================================================
# SECTION 09 - Global Employee Search
# ============================================================

def search_cost_centre_employees(
    db,
    client,
    query: str,
    *,
    cache: EmployeeDirectoryCache | None = None,
    allowed_department_ids: frozenset[int],
    period: Period = "D90",
    limit: int = 20,
) -> list[dict[str, str | int]]:
    """
    Search enabled employees across authorized departments.

    Employee access must be authorized by the API layer
    before invoking this service.

    Search results contain only the information required
    to identify an employee and their department.
    """

    # ========================================================
    # 01 - Search Input Validation
    # ========================================================

    if not isinstance(query, str):
        raise ValueError("Invalid search query.")

    if len(query) > 100:
        raise ValueError("Search query is too long.")

    search_term = _key(query)

    if len(search_term) < 2:
        return []

    if period not in ("D7", "D28", "D90"):
        raise ValueError("Unsupported reporting period.")

    if (
        type(limit) is not int
        or limit < 1
        or limit > 20
    ):
        raise ValueError("Invalid search result limit.")

    # ========================================================
    # 02 - Department Authorization
    # ========================================================

    if not allowed_department_ids:
        return []

    overview = get_cost_centres(
        db,
        period=period,
        detailed=True,
    )

    department_counts = Counter(
        _key(department.department)
        for department in overview.departments
    )

    authorized_departments = {}

    for department in overview.departments:

        department_id = department.department_id

        if department_id not in allowed_department_ids:
            continue

        department_key = _key(
            department.department
        )

        if not department_key:
            continue

        # Exclude ambiguous department names.

        if department_counts[department_key] != 1:
            continue

        authorized_departments[department_key] = {
            "department_id": department_id,
            "department_name": department.department,
        }

    if not authorized_departments:
        return []

    # ========================================================
    # 03 - Microsoft Graph Directory
    # ========================================================

    if cache is not None:
        users = cache.users(client)
    else:
        users = client._get_collection(
            "/users",
            params={
                "$select": (
                    "id,displayName,department,"
                    "accountEnabled,userType"
                ),
                "$top": "999",
            },
        )

    # ========================================================
    # 04 - Employee Matching
    # ========================================================

    results = []

    seen_employee_ids = set()

    search_words = search_term.split()

    for user in users:

        if not isinstance(user, dict):
            continue

        # Enabled accounts only.

        if user.get("accountEnabled") is not True:
            continue

        # Organization members only.

        if _key(user.get("userType")) != "member":
            continue

        # Validate employee identity.

        employee_id = user.get("id")

        if not isinstance(employee_id, str):
            continue

        employee_id = employee_id.strip()

        if not employee_id:
            continue

        if employee_id in seen_employee_ids:
            continue

        # Validate department authorization.

        department_key = _key(
            user.get("department")
        )

        department = authorized_departments.get(
            department_key
        )

        if department is None:
            continue

        # Validate employee display name.

        display_name = user.get("displayName")

        if not isinstance(display_name, str):
            continue

        display_name = " ".join(
            display_name.split()
        )

        if (
            not display_name
            or len(display_name) > 255
        ):
            continue

        normalized_name = _key(display_name)

        # Support partial names and multiple search words.

        if not all(
            word in normalized_name
            for word in search_words
        ):
            continue

        seen_employee_ids.add(employee_id)

        # ====================================================
        # 05 - Search Relevance
        # ====================================================

        if normalized_name == search_term:

            relevance = 0

        elif normalized_name.startswith(search_term):

            relevance = 1

        elif any(
            word.startswith(search_term)
            for word in normalized_name.split()
        ):

            relevance = 2

        else:

            relevance = 3

        results.append(
            (
                relevance,
                normalized_name,
                department_key,
                {
                    "employee_id": employee_id,
                    "display_name": display_name,
                    "department_id": (
                        department["department_id"]
                    ),
                    "department_name": (
                        department["department_name"]
                    ),
                },
            )
        )

    # ========================================================
    # 06 - Sort and Limit Results
    # ========================================================

    results.sort(
        key=lambda item: (
            item[0],
            item[1],
            item[2],
        )
    )

    return [
        item[3]
        for item in results[:limit]
    ]