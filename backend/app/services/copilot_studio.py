"""
AI Usage Pulse - Copilot Studio Analytics

Read-only Microsoft Graph licensing and access aggregates.

Provides:
- Existing dashboard KPI cards
- Department license distribution
- Department visibility
- Product license availability
- Department access rates
- License assignment age
"""

from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime

from app.core.config import settings

from app.integrations.microsoft_graph_client import (
    MicrosoftGraphClient,
)


# ============================================================
# SECTION 01 - Copilot Studio Service Plan
# ============================================================

STUDIO_PLAN = "COPILOT_STUDIO_IN_COPILOT_FOR_M365"


# ============================================================
# SECTION 02 - Department Data Structure
# ============================================================

@dataclass(frozen=True, slots=True)
class DepartmentCount:

    department: str

    licensed_members: int

    enabled_members: int | None


# ============================================================
# SECTION 03 - Product License Data Structure
# ============================================================

@dataclass(frozen=True, slots=True)
class ProductSeats:

    sku_part_number: str

    enabled_seats: int

    assigned_seats: int


# ============================================================
# SECTION 04 - Assignment Age Data Structure
# ============================================================

@dataclass(frozen=True, slots=True)
class AssignmentAge:

    days_0_90: int

    days_91_180: int

    days_181_plus: int


# ============================================================
# SECTION 05 - Dashboard Overview Data Structure
# ============================================================

@dataclass(frozen=True, slots=True)
class StudioOverview:

    retrieved_at: datetime

    licensed_members: int

    members_with_names: int

    members_with_department: int

    department_count: int

    minimum_group_size: int

    departments: tuple[DepartmentCount, ...]

    suppressed_members: int

    unmapped_members: int

    enabled_members: int | None

    product_seats: tuple[ProductSeats, ...] | None

    assignment_age: AssignmentAge | None


# ============================================================
# SECTION 06 - Data Normalization
# ============================================================

def _clean(value: str | None) -> str:

    return " ".join(
        (value or "").split()
    )


# ============================================================
# SECTION 07 - Product License Inventory
# ============================================================

def _inventory(
    skus: list[dict],
) -> tuple[
    set[str],
    tuple[ProductSeats, ...] | None,
]:

    ids: set[str] = set()

    products: dict[str, ProductSeats] = {}

    complete = True

    for sku in skus:

        matches = {

            _clean(
                p.get("servicePlanId")
            ).lower()

            for p in sku["servicePlans"]

            if p.get("servicePlanName")
            == STUDIO_PLAN

        }

        if not matches:
            continue

        ids.update(matches)

        if (
            sku.get("appliesTo") != "User"
            or sku.get("capabilityStatus") != "Enabled"
        ):

            continue

        name = _clean(
            sku.get("skuPartNumber")
        )

        enabled = (
            sku.get("prepaidUnits") or {}
        ).get("enabled")

        assigned = sku.get("consumedUnits")

        if (
            not name
            or name.casefold() in products
            or type(enabled) is not int
            or enabled < 0
            or type(assigned) is not int
            or assigned < 0
        ):

            complete = False

            continue

        products[name.casefold()] = ProductSeats(

            sku_part_number=name,

            enabled_seats=enabled,

            assigned_seats=assigned,

        )

    if not ids or "" in ids:

        raise ValueError(
            "Studio service plan unavailable."
        )

    rows = sorted(

        products.values(),

        key=lambda p: (
            -p.enabled_seats,
            p.sku_part_number,
        ),

    )

    return (
        ids,
        tuple(rows) if complete and rows else None,
    )


# ============================================================
# SECTION 08 - License Assignment Age Calculation
# ============================================================

def _age_band(
    plans: list[dict],
    now: datetime,
) -> int | None:

    dates: set[datetime] = set()

    for plan in plans:

        raw = plan.get("assignedDateTime")

        if not isinstance(raw, str):

            return None

        try:

            date = datetime.fromisoformat(raw)

            if date.tzinfo is None or date > now:

                return None

            dates.add(
                date.astimezone(UTC)
            )

        except (
            ValueError,
            OverflowError,
        ):

            return None

    # Multiple distinct dates require further verification.

    if len(dates) != 1:

        return None

    days = (
        now - dates.pop()
    ).days

    if days <= 90:

        return 0

    if days <= 180:

        return 1

    return 2


# ============================================================
# SECTION 09 - Copilot Studio Dashboard Overview
# ============================================================

def get_studio_overview(
    client: MicrosoftGraphClient,
    *,
    member_rows: list[tuple[str, str]] | None = None,
) -> StudioOverview:

    # --------------------------------------------------------
    # Privacy and release controls
    # --------------------------------------------------------

    if not all(

        flag is True

        for flag in (

            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,

            settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED,

            settings.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED,

        )

    ):

        raise PermissionError(
            "Department license reporting is unavailable."
        )

    minimum = max(
        10,
        settings.PRIVACY_MIN_GROUP_SIZE,
    )

    # --------------------------------------------------------
    # Retrieve product inventory
    # --------------------------------------------------------

    plan_ids, products = _inventory(
        client.get_subscribed_skus()
    )

    # --------------------------------------------------------
    # Retrieve Microsoft Graph directory accounts
    # --------------------------------------------------------

    users = client._get_collection(

        "/users",

        params={

            "$select": (

                "id,assignedPlans,accountEnabled,"
                "userType,displayName,department"

            ),

            "$top": "999",

        },

    )

    if not users:

        raise ValueError(
            "Directory inventory unavailable."
        )

    # --------------------------------------------------------
    # Initialize dashboard aggregation
    # --------------------------------------------------------

    now = datetime.now(UTC)

    seen: set[str] = set()

    labels: dict[str, str] = {}

    groups: Counter[str] = Counter()

    totals: Counter[str] = Counter()

    members = 0

    named = 0

    workforce = 0

    ages = [0, 0, 0]

    # --------------------------------------------------------
    # Process directory records
    # --------------------------------------------------------

    for user in users:

        uid = _clean(
            user.get("id")
        ).lower()

        plans = user.get(
            "assignedPlans"
        )

        if (
            not uid
            or uid in seen
            or not isinstance(plans, list)
        ):

            raise ValueError(
                "Incomplete or duplicate directory record."
            )

        seen.add(uid)

        # ----------------------------------------------------
        # Identify enabled Studio plans
        # ----------------------------------------------------

        studio = [

            p for p in plans

            if p["capabilityStatus"] == "Enabled"

            and p["servicePlanId"].lower()
            in plan_ids

        ]

        # ----------------------------------------------------
        # Validate account status
        # ----------------------------------------------------

        enabled = user.get(
            "accountEnabled"
        )

        kind = _clean(
            user.get("userType")
        ).casefold()

        if studio and (

            type(enabled) is not bool

            or kind not in {
                "member",
                "guest",
            }

        ):

            raise ValueError(
                "Invalid account status or type."
            )

        # Exclude disabled accounts and guests.

        if (
            enabled is not True
            or kind != "member"
        ):

            continue

        # ----------------------------------------------------
        # Count all enabled members
        # ----------------------------------------------------

        department = _clean(
            user.get("department")
        )

        key = department.casefold()

        workforce += 1

        totals[key] += 1

        # ----------------------------------------------------
        # Count Studio licensed members
        # ----------------------------------------------------

        if not studio:

            continue

        members += 1
        if member_rows is not None:
            member_rows.append((
                _clean(user.get("displayName")),
                _clean(user.get("department")),
            ))

        if _clean(
            user.get("displayName")
        ):

            named += 1

        # ----------------------------------------------------
        # Department distribution
        # ----------------------------------------------------

        if key:

            labels.setdefault(
                key,
                department,
            )

            groups[key] += 1

        # ----------------------------------------------------
        # Assignment age distribution
        # ----------------------------------------------------

        band = _age_band(
            studio,
            now,
        )

        if band is not None:

            ages[band] += 1

    # --------------------------------------------------------
    # Protect small department access groups
    # --------------------------------------------------------

    def safe_total(
        total: int,
        count: int,
    ) -> int | None:

        if (

            0 < count < minimum

            or 0 < total - count < minimum

        ):

            return None

        return total

    # --------------------------------------------------------
    # Privacy-filtered department distribution
    # --------------------------------------------------------

    visible = tuple(

        DepartmentCount(

            department=labels[key],

            licensed_members=count,

            enabled_members=safe_total(
                totals[key],
                count,
            ),

        )

        for key, count in sorted(

            groups.items(),

            key=lambda row: (
                -row[1],
                row[0],
            ),

        )

        if count >= minimum

    )

    # --------------------------------------------------------
    # Department coverage
    # --------------------------------------------------------

    mapped = sum(
        groups.values()
    )

    shown = sum(

        row.licensed_members

        for row in visible

    )

    # --------------------------------------------------------
    # Validate assignment age privacy and completeness
    # --------------------------------------------------------

    age = None

    if (

        sum(ages) == members

        and all(

            n == 0 or n >= minimum

            for n in ages

        )

    ):

        age = AssignmentAge(

            days_0_90=ages[0],

            days_91_180=ages[1],

            days_181_plus=ages[2],

        )

    # --------------------------------------------------------
    # Final dashboard response
    # --------------------------------------------------------

    return StudioOverview(

        retrieved_at=now,

        licensed_members=members,

        members_with_names=named,

        members_with_department=mapped,

        department_count=len(groups),

        minimum_group_size=minimum,

        departments=visible,

        suppressed_members=mapped - shown,

        unmapped_members=members - mapped,

        enabled_members=safe_total(
            workforce,
            members,
        ),

        product_seats=products,

        assignment_age=age,

    )