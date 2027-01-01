"""
AI Usage Pulse
Copilot Studio Employee and Department Analytics

Data sources:
    Microsoft Dataverse
    Microsoft Graph

Identity mapping:
    Copilot Studio sender Entra object ID
    Microsoft Graph directory object ID

Responsibilities:
    Employee identity reconciliation
    Employee usage analytics
    Department analytics
    Agent usage analytics
    Usage frequency classification
    Daily employee activity
    Data quality reporting

This is an internal analytics service.

Employee-level results require administrator authorization
at the API layer. Internal records must never be exposed
through an unrestricted API response.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from typing import Any, Iterable
from uuid import UUID

from app.core.config import settings

from app.integrations.microsoft_graph_client import (
    MicrosoftGraphClient,
)

from app.services.copilot_studio_conversations import (
    CopilotStudioConversation,
    CopilotStudioConversationAnalytics,
    CopilotStudioConversationKpis,
    get_copilot_studio_conversation_analytics,
    _build_kpis,
)


# ============================================================
# SECTION 01 - Constants
# ============================================================

DEFAULT_REPORTING_DAYS = 28

MAX_SEARCH_LENGTH = 150

MAX_SEARCH_RESULTS = 100

UNASSIGNED_DEPARTMENT = "Unassigned"

GRAPH_EMPLOYEE_FIELDS = (
    "id",
    "displayName",
    "mail",
    "userPrincipalName",
    "department",
    "jobTitle",
    "accountEnabled",
    "userType",
)

USAGE_FREQUENCY_ORDER = (
    "Heavy",
    "Frequent",
    "Regular",
    "Light",
)


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioUserError(RuntimeError):
    """Base employee analytics exception."""


class CopilotStudioUserValidationError(
    CopilotStudioUserError
):
    """Invalid employee analytics data."""


class CopilotStudioDirectoryError(
    CopilotStudioUserError
):
    """Microsoft Graph directory retrieval failed."""


# ============================================================
# SECTION 03 - Internal Directory Employee
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioDirectoryEmployee:

    object_id: str = field(repr=False)

    display_name: str = field(repr=False)

    email: str | None = field(repr=False)

    department: str

    job_title: str | None

    account_enabled: bool | None

    user_type: str | None

    @property
    def is_eligible(self) -> bool:

        return (
            self.account_enabled is True
            and self.user_type is not None
            and self.user_type.casefold() == "member"
        )


# ============================================================
# SECTION 04 - Employee Agent Usage
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEmployeeAgentUsage:

    environment: str

    agent_id: str

    agent_name: str

    conversations: int

    sessions: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    resolved_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    last_activity_at: datetime | None


# ============================================================
# SECTION 05 - Employee Analytics Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEmployeeUsage:

    employee_id: str = field(repr=False)

    employee_name: str = field(repr=False)

    email: str | None = field(repr=False)

    department: str

    job_title: str | None

    environments: tuple[str, ...]

    total_conversations: int

    total_sessions: int

    active_days: int

    agents_used: int

    user_messages: int

    agent_messages: int

    total_messages: int

    engaged_sessions: int

    unengaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    abandonment_rate: float | None

    average_session_duration_seconds: float | None

    average_turns_per_session: float | None

    average_messages_per_conversation: float | None

    topic_recognitions: int

    topic_redirects: int

    error_events: int

    first_activity_at: datetime

    last_activity_at: datetime

    usage_frequency: str

    agent_usage: tuple[
        CopilotStudioEmployeeAgentUsage,
        ...,
    ]


# ============================================================
# SECTION 06 - Department Analytics
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioDepartmentUsage:

    department: str

    active_employees: int

    total_conversations: int

    total_sessions: int

    active_agents: int

    active_days: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    unengaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    abandonment_rate: float | None

    average_session_duration_seconds: float | None

    average_conversations_per_employee: float | None

    average_sessions_per_employee: float | None

    employee_share_percentage: float | None

    conversation_share_percentage: float | None

    last_activity_at: datetime | None


# ============================================================
# SECTION 07 - Employee Analytics KPIs
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioUserKpis:

    active_employees: int

    active_departments: int

    reportable_departments: int

    suppressed_departments: int

    active_agents: int

    attributed_conversations: int

    unattributed_conversations: int

    total_sessions: int

    user_messages: int

    agent_messages: int

    total_messages: int

    engaged_sessions: int

    unengaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    attribution_percentage: float | None

    average_conversations_per_employee: float | None

    average_sessions_per_employee: float | None

    average_agents_per_employee: float | None

    average_active_days_per_employee: float | None

    average_session_duration_seconds: float | None

    heavy_users: int

    frequent_users: int

    regular_users: int

    light_users: int


# ============================================================
# SECTION 08 - Usage Frequency Distribution
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioUsageFrequency:

    label: str

    employees: int

    percentage: float | None


# ============================================================
# SECTION 09 - Daily Employee Activity
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEmployeeDailyTrend:

    activity_date: date

    active_employees: int

    conversations: int

    sessions: int

    active_agents: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    resolved_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None


@dataclass(frozen=True, slots=True)
class CopilotStudioDepartmentDailyTrend:

    activity_date: date

    department: str

    active_employees: int

    conversations: int

    sessions: int

    user_messages: int

    agent_messages: int


# ============================================================
# SECTION 10 - Environment Analytics
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioUserEnvironmentSummary:

    environment: str

    active_employees: int

    active_agents: int

    conversations: int

    sessions: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    conversation_percentage: float | None


# ============================================================
# SECTION 11 - Identity Mapping Quality
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioUserDataQuality:

    total_conversations: int

    attributed_conversations: int

    unmatched_directory_conversations: int

    missing_sender_conversations: int

    multiple_sender_conversations: int

    guest_conversations: int

    disabled_account_conversations: int

    unknown_account_status_conversations: int

    unsupported_user_type_conversations: int

    employees_without_department: int

    employees_without_email: int

    employees_without_job_title: int

    unique_sender_candidates: int

    matched_directory_identities: int

    eligible_employee_identities: int

    unmatched_directory_identities: int

    duplicate_directory_records: int

    minimum_department_group_size: int

    suppressed_departments: int

    suppressed_department_day_groups: int


# ============================================================
# SECTION 12 - Complete Analytics Response
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioUserAnalytics:

    generated_at: datetime

    period_start: datetime

    period_end: datetime

    mode: str

    environments: tuple[str, ...]

    kpis: CopilotStudioUserKpis

    employees: tuple[
        CopilotStudioEmployeeUsage,
        ...,
    ] = field(repr=False)

    departments: tuple[
        CopilotStudioDepartmentUsage,
        ...,
    ]

    daily_trend: tuple[
        CopilotStudioEmployeeDailyTrend,
        ...,
    ]

    department_daily_trend: tuple[
        CopilotStudioDepartmentDailyTrend,
        ...,
    ]

    environment_summary: tuple[
        CopilotStudioUserEnvironmentSummary,
        ...,
    ]

    usage_frequency: tuple[
        CopilotStudioUsageFrequency,
        ...,
    ]

    data_quality: CopilotStudioUserDataQuality


# ============================================================
# SECTION 13 - General Utilities
# ============================================================

def _text(
    value: Any,
) -> str | None:

    if value is None:
        return None

    if not isinstance(value, str):
        return None

    normalized = " ".join(
        value.strip().split()
    )

    return normalized or None


def _object_id(
    value: Any,
) -> str | None:

    if not isinstance(value, str):
        return None

    try:

        identifier = UUID(
            value.strip()
        )

    except ValueError:
        return None

    if identifier.int == 0:
        return None

    return str(identifier)


def _percentage(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator <= 0:
        return None

    return round(
        numerator * 100 / denominator,
        2,
    )


def _ratio(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator <= 0:
        return None

    return round(
        numerator / denominator,
        2,
    )


def _department_key(
    value: str,
) -> str:

    return " ".join(
        value.casefold().split()
    )


def _minimum_group_size() -> int:

    value = getattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        None,
    )

    if (
        type(value) is not int
        or value < 1
    ):

        raise CopilotStudioUserValidationError(
            "Privacy minimum group size is unavailable."
        )

    return value


def _activity_time(
    conversation: CopilotStudioConversation,
) -> datetime:

    return (
        conversation.last_activity_at
        or conversation.started_at
    )


# ============================================================
# SECTION 14 - Usage Frequency Classification
# ============================================================

def _usage_frequency(
    active_days: int,
    reporting_days: int,
) -> str:

    if reporting_days <= 0:

        raise ValueError(
            "Invalid reporting period."
        )

    if (
        active_days < 0
        or active_days > reporting_days
    ):

        raise ValueError(
            "Invalid active day count."
        )

    ratio = active_days / reporting_days

    if ratio >= 0.50:
        return "Heavy"

    if ratio >= 0.25:
        return "Frequent"

    if ratio >= 0.10:
        return "Regular"

    return "Light"


# ============================================================
# SECTION 15 - Microsoft Graph Employee Retrieval
# ============================================================

def _retrieve_directory_records(
    graph_client: MicrosoftGraphClient | None = None,
) -> Iterable[dict[str, Any]]:

    client = (
        graph_client
        if graph_client is not None
        else MicrosoftGraphClient()
    )

    try:

        records = client._get_collection(
            "/users",
            params={
                "$select": ",".join(
                    GRAPH_EMPLOYEE_FIELDS
                ),
                "$top": "999",
            },
        )

        for record in records:

            if not isinstance(record, dict):

                raise CopilotStudioDirectoryError(
                    "Unexpected Microsoft Graph user record."
                )

            yield record

    except CopilotStudioDirectoryError:

        raise

    except Exception:

        raise CopilotStudioDirectoryError(
            "Microsoft Graph employee directory "
            "retrieval failed."
        ) from None


# ============================================================
# SECTION 16 - Directory Employee Normalization
# ============================================================

def _map_directory_employee(
    record: dict[str, Any],
) -> CopilotStudioDirectoryEmployee:

    object_id = _object_id(
        record.get("id")
    )

    if object_id is None:

        raise CopilotStudioUserValidationError(
            "Invalid Microsoft Graph employee identifier."
        )

    display_name = _text(
        record.get("displayName")
    )

    email = (
        _text(record.get("mail"))
        or _text(record.get("userPrincipalName"))
    )

    department = (
        _text(record.get("department"))
        or UNASSIGNED_DEPARTMENT
    )

    job_title = _text(
        record.get("jobTitle")
    )

    enabled = record.get("accountEnabled")

    if type(enabled) is not bool:

        enabled = None

    user_type = _text(
        record.get("userType")
    )

    return CopilotStudioDirectoryEmployee(
        object_id=object_id,
        display_name=(
            display_name
            or "Unnamed directory account"
        ),
        email=email,
        department=department,
        job_title=job_title,
        account_enabled=enabled,
        user_type=user_type,
    )


# ============================================================
# SECTION 17 - Directory Index
# ============================================================

def _build_directory_index(
    records: Iterable[dict[str, Any]],
    required_ids: set[str],
    quality: Counter[str],
) -> dict[str, CopilotStudioDirectoryEmployee]:

    directory: dict[
        str,
        CopilotStudioDirectoryEmployee,
    ] = {}

    for record in records:

        if not isinstance(record, dict):

            raise CopilotStudioDirectoryError(
                "Invalid Graph directory record."
            )

        object_id = _object_id(
            record.get("id")
        )

        if (
            object_id is None
            or object_id not in required_ids
        ):
            continue

        employee = _map_directory_employee(
            record
        )

        existing = directory.get(object_id)

        if existing is not None:

            if existing != employee:

                raise CopilotStudioUserValidationError(
                    "Conflicting Microsoft Graph "
                    "identity records."
                )

            quality[
                "duplicate_directory_records"
            ] += 1

            continue

        directory[object_id] = employee

    return directory


# ============================================================
# SECTION 18 - Conversation Identity Attribution
# ============================================================

def _attribute_conversations(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    directory: dict[
        str,
        CopilotStudioDirectoryEmployee,
    ],
    quality: Counter[str],
) -> dict[str, list[CopilotStudioConversation]]:

    grouped: dict[
        str,
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    for conversation in conversations:

        if conversation.sender_identity_count > 1:

            quality[
                "multiple_sender_conversations"
            ] += 1

            continue

        if conversation.sender_identity_count != 1:

            quality[
                "missing_sender_conversations"
            ] += 1

            continue

        object_id = _object_id(
            conversation.sender_object_id
        )

        if object_id is None:

            quality[
                "missing_sender_conversations"
            ] += 1

            continue

        employee = directory.get(object_id)

        if employee is None:

            quality[
                "unmatched_directory_conversations"
            ] += 1

            continue

        user_type = (
            employee.user_type or ""
        ).casefold()

        if user_type == "guest":

            quality[
                "guest_conversations"
            ] += 1

            continue

        if user_type != "member":

            quality[
                "unsupported_user_type_conversations"
            ] += 1

            continue

        if employee.account_enabled is False:

            quality[
                "disabled_account_conversations"
            ] += 1

            continue

        if employee.account_enabled is not True:

            quality[
                "unknown_account_status_conversations"
            ] += 1

            continue

        grouped[object_id].append(
            conversation
        )

        quality[
            "attributed_conversations"
        ] += 1

    return dict(grouped)


# ============================================================
# SECTION 19 - Employee Agent Usage
# ============================================================

def _build_employee_agent_usage(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
) -> tuple[CopilotStudioEmployeeAgentUsage, ...]:

    grouped: dict[
        tuple[str, str],
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    for conversation in conversations:

        if (
            not conversation.has_agent_mapping
            or conversation.agent_id is None
        ):
            continue

        key = (
            conversation.environment,
            conversation.agent_id,
        )

        grouped[key].append(
            conversation
        )

    results: list[
        CopilotStudioEmployeeAgentUsage
    ] = []

    for key, members in grouped.items():

        environment, agent_id = key

        kpis = _build_kpis(
            tuple(members)
        )

        results.append(
            CopilotStudioEmployeeAgentUsage(
                environment=environment,
                agent_id=agent_id,
                agent_name=(
                    members[0].agent_name
                    or "Unknown agent"
                ),
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
                last_activity_at=max(
                    _activity_time(item)
                    for item in members
                ),
            )
        )

    return tuple(
        sorted(
            results,
            key=lambda item: (
                -item.conversations,
                -item.sessions,
                item.agent_name.casefold(),
                item.environment,
                item.agent_id,
            ),
        )
    )


# ============================================================
# SECTION 20 - Employee Usage Construction
# ============================================================

def _build_employee_usage(
    employee: CopilotStudioDirectoryEmployee,
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    reporting_days: int,
) -> CopilotStudioEmployeeUsage:

    if not conversations:

        raise CopilotStudioUserValidationError(
            "Employee activity records are required."
        )

    kpis = _build_kpis(
        conversations
    )

    active_days = len(
        {
            item.started_at.date()
            for item in conversations
        }
    )

    environments = tuple(
        sorted(
            {
                item.environment
                for item in conversations
            }
        )
    )

    agent_usage = _build_employee_agent_usage(
        conversations
    )

    return CopilotStudioEmployeeUsage(
        employee_id=employee.object_id,
        employee_name=employee.display_name,
        email=employee.email,
        department=employee.department,
        job_title=employee.job_title,
        environments=environments,
        total_conversations=kpis.total_conversations,
        total_sessions=kpis.total_sessions,
        active_days=active_days,
        agents_used=len(agent_usage),
        user_messages=kpis.user_messages,
        agent_messages=kpis.agent_messages,
        total_messages=kpis.total_messages,
        engaged_sessions=kpis.engaged_sessions,
        unengaged_sessions=kpis.unengaged_sessions,
        resolved_sessions=kpis.resolved_sessions,
        abandoned_sessions=kpis.abandoned_sessions,
        escalated_sessions=kpis.escalated_sessions,
        engagement_rate=kpis.engagement_rate,
        resolution_rate=kpis.resolution_rate,
        abandonment_rate=kpis.abandonment_rate,
        average_session_duration_seconds=(
            kpis.average_session_duration_seconds
        ),
        average_turns_per_session=(
            kpis.average_turns_per_session
        ),
        average_messages_per_conversation=(
            kpis.average_messages_per_conversation
        ),
        topic_recognitions=kpis.topic_recognitions,
        topic_redirects=kpis.topic_redirects,
        error_events=kpis.error_events,
        first_activity_at=min(
            item.started_at
            for item in conversations
        ),
        last_activity_at=max(
            _activity_time(item)
            for item in conversations
        ),
        usage_frequency=_usage_frequency(
            active_days,
            reporting_days,
        ),
        agent_usage=agent_usage,
    )


# ============================================================
# SECTION 21 - Employee Inventory
# ============================================================

def _build_employees(
    grouped: dict[
        str,
        list[CopilotStudioConversation],
    ],
    directory: dict[
        str,
        CopilotStudioDirectoryEmployee,
    ],
    reporting_days: int,
) -> tuple[CopilotStudioEmployeeUsage, ...]:

    employees: list[
        CopilotStudioEmployeeUsage
    ] = []

    for object_id, conversations in grouped.items():

        employee = directory[object_id]

        employees.append(
            _build_employee_usage(
                employee,
                tuple(conversations),
                reporting_days,
            )
        )

    return tuple(
        sorted(
            employees,
            key=lambda item: (
                -item.total_conversations,
                -item.total_sessions,
                item.employee_name.casefold(),
                item.employee_id,
            ),
        )
    )


# ============================================================
# SECTION 22 - Department Analytics
# ============================================================

def _build_departments(
    grouped: dict[
        str,
        list[CopilotStudioConversation],
    ],
    directory: dict[
        str,
        CopilotStudioDirectoryEmployee,
    ],
    minimum_group_size: int,
    quality: Counter[str],
) -> tuple[CopilotStudioDepartmentUsage, ...]:

    department_employees: dict[
        str,
        set[str],
    ] = defaultdict(set)

    department_conversations: dict[
        str,
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    department_names: dict[str, str] = {}

    total_employees = len(grouped)

    total_conversations = sum(
        len(items)
        for items in grouped.values()
    )

    for object_id, items in grouped.items():

        employee = directory[object_id]

        key = _department_key(
            employee.department
        )

        department_names.setdefault(
            key,
            employee.department,
        )

        department_employees[key].add(
            object_id
        )

        department_conversations[key].extend(
            items
        )

    quality["active_departments"] = len(
        department_employees
    )

    results: list[
        CopilotStudioDepartmentUsage
    ] = []

    for key, object_ids in department_employees.items():

        employee_count = len(object_ids)

        if employee_count < minimum_group_size:

            quality[
                "suppressed_departments"
            ] += 1

            continue

        members = tuple(
            department_conversations[key]
        )

        kpis = _build_kpis(members)

        active_days = len(
            {
                item.started_at.date()
                for item in members
            }
        )

        results.append(
            CopilotStudioDepartmentUsage(
                department=department_names[key],
                active_employees=employee_count,
                total_conversations=kpis.total_conversations,
                total_sessions=kpis.total_sessions,
                active_agents=kpis.active_agents,
                active_days=active_days,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                unengaged_sessions=kpis.unengaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                abandoned_sessions=kpis.abandoned_sessions,
                escalated_sessions=kpis.escalated_sessions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
                abandonment_rate=kpis.abandonment_rate,
                average_session_duration_seconds=(
                    kpis.average_session_duration_seconds
                ),
                average_conversations_per_employee=_ratio(
                    kpis.total_conversations,
                    employee_count,
                ),
                average_sessions_per_employee=_ratio(
                    kpis.total_sessions,
                    employee_count,
                ),
                employee_share_percentage=_percentage(
                    employee_count,
                    total_employees,
                ),
                conversation_share_percentage=_percentage(
                    kpis.total_conversations,
                    total_conversations,
                ),
                last_activity_at=max(
                    (
                        _activity_time(item)
                        for item in members
                    ),
                    default=None,
                ),
            )
        )

    return tuple(
        sorted(
            results,
            key=lambda item: (
                -item.total_conversations,
                -item.active_employees,
                item.department.casefold(),
            ),
        )
    )


# ============================================================
# SECTION 23 - Daily Employee Analytics
# ============================================================

def _build_daily_trend(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    start: datetime,
    end: datetime,
) -> tuple[CopilotStudioEmployeeDailyTrend, ...]:

    grouped: dict[
        date,
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    for item in conversations:

        grouped[
            item.started_at.date()
        ].append(item)

    current = start.date()

    final = (
        end - timedelta(microseconds=1)
    ).date()

    results: list[
        CopilotStudioEmployeeDailyTrend
    ] = []

    while current <= final:

        members = tuple(
            grouped.get(
                current,
                [],
            )
        )

        kpis = _build_kpis(members)

        results.append(
            CopilotStudioEmployeeDailyTrend(
                activity_date=current,
                active_employees=kpis.unique_sender_ids,
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                active_agents=kpis.active_agents,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
            )
        )

        current += timedelta(days=1)

    return tuple(results)


# ============================================================
# SECTION 24 - Daily Department Trends
# ============================================================

def _build_department_daily_trend(
    grouped: dict[
        str,
        list[CopilotStudioConversation],
    ],
    directory: dict[
        str,
        CopilotStudioDirectoryEmployee,
    ],
    minimum_group_size: int,
    quality: Counter[str],
) -> tuple[CopilotStudioDepartmentDailyTrend, ...]:

    daily: dict[
        tuple[date, str],
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    names: dict[str, str] = {}

    for object_id, conversations in grouped.items():

        department = directory[
            object_id
        ].department

        department_key = _department_key(
            department
        )

        names.setdefault(
            department_key,
            department,
        )

        for conversation in conversations:

            key = (
                conversation.started_at.date(),
                department_key,
            )

            daily[key].append(
                conversation
            )

    results: list[
        CopilotStudioDepartmentDailyTrend
    ] = []

    for key, members in daily.items():

        activity_date, department_key = key

        kpis = _build_kpis(
            tuple(members)
        )

        if kpis.unique_sender_ids < minimum_group_size:

            quality[
                "suppressed_department_day_groups"
            ] += 1

            continue

        results.append(
            CopilotStudioDepartmentDailyTrend(
                activity_date=activity_date,
                department=names[department_key],
                active_employees=kpis.unique_sender_ids,
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
            )
        )

    return tuple(
        sorted(
            results,
            key=lambda item: (
                item.activity_date,
                item.department.casefold(),
            ),
        )
    )


# ============================================================
# SECTION 25 - Environment Analytics
# ============================================================

def _build_environment_summary(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    environments: tuple[str, ...],
) -> tuple[CopilotStudioUserEnvironmentSummary, ...]:

    results: list[
        CopilotStudioUserEnvironmentSummary
    ] = []

    for environment in environments:

        members = tuple(
            item
            for item in conversations
            if item.environment == environment
        )

        kpis = _build_kpis(members)

        results.append(
            CopilotStudioUserEnvironmentSummary(
                environment=environment,
                active_employees=kpis.unique_sender_ids,
                active_agents=kpis.active_agents,
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                abandoned_sessions=kpis.abandoned_sessions,
                escalated_sessions=kpis.escalated_sessions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
                conversation_percentage=_percentage(
                    len(members),
                    len(conversations),
                ),
            )
        )

    return tuple(results)


# ============================================================
# SECTION 26 - Usage Frequency Distribution
# ============================================================

def _build_frequency_distribution(
    employees: tuple[
        CopilotStudioEmployeeUsage,
        ...,
    ],
) -> tuple[CopilotStudioUsageFrequency, ...]:

    counts = Counter(
        item.usage_frequency
        for item in employees
    )

    return tuple(
        CopilotStudioUsageFrequency(
            label=label,
            employees=counts[label],
            percentage=_percentage(
                counts[label],
                len(employees),
            ),
        )
        for label in USAGE_FREQUENCY_ORDER
    )


# ============================================================
# SECTION 27 - Employee KPI Calculation
# ============================================================

def _build_employee_kpis(
    employees: tuple[
        CopilotStudioEmployeeUsage,
        ...,
    ],
    conversation_kpis: CopilotStudioConversationKpis,
    source_conversations: int,
    quality: Counter[str],
) -> CopilotStudioUserKpis:

    employee_count = len(employees)

    frequencies = Counter(
        item.usage_frequency
        for item in employees
    )

    attributed = (
        conversation_kpis.total_conversations
    )

    active_departments = quality[
        "active_departments"
    ]

    suppressed_departments = quality[
        "suppressed_departments"
    ]

    return CopilotStudioUserKpis(
        active_employees=employee_count,
        active_departments=active_departments,
        reportable_departments=(
            active_departments
            - suppressed_departments
        ),
        suppressed_departments=suppressed_departments,
        active_agents=conversation_kpis.active_agents,
        attributed_conversations=attributed,
        unattributed_conversations=(
            source_conversations - attributed
        ),
        total_sessions=conversation_kpis.total_sessions,
        user_messages=conversation_kpis.user_messages,
        agent_messages=conversation_kpis.agent_messages,
        total_messages=conversation_kpis.total_messages,
        engaged_sessions=conversation_kpis.engaged_sessions,
        unengaged_sessions=conversation_kpis.unengaged_sessions,
        resolved_sessions=conversation_kpis.resolved_sessions,
        abandoned_sessions=conversation_kpis.abandoned_sessions,
        escalated_sessions=conversation_kpis.escalated_sessions,
        engagement_rate=conversation_kpis.engagement_rate,
        resolution_rate=conversation_kpis.resolution_rate,
        attribution_percentage=_percentage(
            attributed,
            source_conversations,
        ),
        average_conversations_per_employee=_ratio(
            attributed,
            employee_count,
        ),
        average_sessions_per_employee=_ratio(
            conversation_kpis.total_sessions,
            employee_count,
        ),
        average_agents_per_employee=_ratio(
            sum(
                item.agents_used
                for item in employees
            ),
            employee_count,
        ),
        average_active_days_per_employee=_ratio(
            sum(
                item.active_days
                for item in employees
            ),
            employee_count,
        ),
        average_session_duration_seconds=(
            conversation_kpis.average_session_duration_seconds
        ),
        heavy_users=frequencies["Heavy"],
        frequent_users=frequencies["Frequent"],
        regular_users=frequencies["Regular"],
        light_users=frequencies["Light"],
    )


# ============================================================
# SECTION 28 - Complete User Analytics Construction
# ============================================================

def build_copilot_studio_user_analytics(
    *,
    admin_department_reporting: bool = False,
    conversation_analytics: CopilotStudioConversationAnalytics,
    directory_records: Iterable[dict[str, Any]],
) -> CopilotStudioUserAnalytics:

    conversations = (
        conversation_analytics.conversations
    )

    if (
        conversation_analytics.period_start
        >= conversation_analytics.period_end
    ):

        raise CopilotStudioUserValidationError(
            "Invalid reporting period."
        )

    reporting_days = (
        (
            conversation_analytics.period_end
            - timedelta(microseconds=1)
        ).date()
        - conversation_analytics.period_start.date()
    ).days + 1

    if reporting_days <= 0:

        raise CopilotStudioUserValidationError(
            "Invalid reporting period length."
        )

    minimum_group_size = (
        1
        if admin_department_reporting is True
        else _minimum_group_size()
    )

    quality: Counter[str] = Counter()

    required_ids = {
        normalized
        for conversation in conversations
        if conversation.sender_identity_count == 1
        and (
            normalized := _object_id(
                conversation.sender_object_id
            )
        ) is not None
    }

    if required_ids:

        directory = _build_directory_index(
            directory_records,
            required_ids,
            quality,
        )

    else:

        directory = {}

    grouped = _attribute_conversations(
        conversations,
        directory,
        quality,
    )

    employees = _build_employees(
        grouped,
        directory,
        reporting_days,
    )

    attributed = tuple(
        item
        for members in grouped.values()
        for item in members
    )

    departments = _build_departments(
        grouped,
        directory,
        minimum_group_size,
        quality,
    )

    daily_trend = _build_daily_trend(
        attributed,
        conversation_analytics.period_start,
        conversation_analytics.period_end,
    )

    department_daily_trend = (
        _build_department_daily_trend(
            grouped,
            directory,
            minimum_group_size,
            quality,
        )
    )

    environment_summary = _build_environment_summary(
        attributed,
        conversation_analytics.environments,
    )

    usage_frequency = _build_frequency_distribution(
        employees
    )

    attributed_kpis = _build_kpis(
        attributed
    )

    kpis = _build_employee_kpis(
        employees,
        attributed_kpis,
        len(conversations),
        quality,
    )

    data_quality = CopilotStudioUserDataQuality(
        total_conversations=len(conversations),
        attributed_conversations=len(attributed),
        unmatched_directory_conversations=quality[
            "unmatched_directory_conversations"
        ],
        missing_sender_conversations=quality[
            "missing_sender_conversations"
        ],
        multiple_sender_conversations=quality[
            "multiple_sender_conversations"
        ],
        guest_conversations=quality[
            "guest_conversations"
        ],
        disabled_account_conversations=quality[
            "disabled_account_conversations"
        ],
        unknown_account_status_conversations=quality[
            "unknown_account_status_conversations"
        ],
        unsupported_user_type_conversations=quality[
            "unsupported_user_type_conversations"
        ],
        employees_without_department=sum(
            item.department == UNASSIGNED_DEPARTMENT
            for item in employees
        ),
        employees_without_email=sum(
            item.email is None
            for item in employees
        ),
        employees_without_job_title=sum(
            item.job_title is None
            for item in employees
        ),
        unique_sender_candidates=len(required_ids),
        matched_directory_identities=len(directory),
        eligible_employee_identities=len(employees),
        unmatched_directory_identities=len(
            required_ids - directory.keys()
        ),
        duplicate_directory_records=quality[
            "duplicate_directory_records"
        ],
        minimum_department_group_size=minimum_group_size,
        suppressed_departments=quality[
            "suppressed_departments"
        ],
        suppressed_department_day_groups=quality[
            "suppressed_department_day_groups"
        ],
    )

    accounted_for = (
        data_quality.attributed_conversations
        + data_quality.unmatched_directory_conversations
        + data_quality.missing_sender_conversations
        + data_quality.multiple_sender_conversations
        + data_quality.guest_conversations
        + data_quality.disabled_account_conversations
        + data_quality.unknown_account_status_conversations
        + data_quality.unsupported_user_type_conversations
    )

    if accounted_for != len(conversations):

        raise CopilotStudioUserValidationError(
            "Employee conversation attribution mismatch."
        )

    return CopilotStudioUserAnalytics(
        generated_at=datetime.now(timezone.utc),
        period_start=conversation_analytics.period_start,
        period_end=conversation_analytics.period_end,
        mode=conversation_analytics.mode,
        environments=conversation_analytics.environments,
        kpis=kpis,
        employees=employees,
        departments=departments,
        daily_trend=daily_trend,
        department_daily_trend=department_daily_trend,
        environment_summary=environment_summary,
        usage_frequency=usage_frequency,
        data_quality=data_quality,
    )


# ============================================================
# SECTION 29 - Live User Analytics
# ============================================================

def get_copilot_studio_user_analytics(
    *,
    admin_department_reporting: bool = False,
    environment: str | None = None,
    days: int = DEFAULT_REPORTING_DAYS,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    mode: str = "business",
    conversation_analytics: (
        CopilotStudioConversationAnalytics | None
    ) = None,
    graph_client: MicrosoftGraphClient | None = None,
) -> CopilotStudioUserAnalytics:

    if conversation_analytics is None:

        conversation_analytics = (
            get_copilot_studio_conversation_analytics(
                environment=environment,
                days=days,
                start_date=start_date,
                end_date=end_date,
                mode=mode,
            )
        )

    else:

        if (
            conversation_analytics.mode
            != mode.strip().casefold()
        ):

            raise ValueError(
                "Conversation mode does not match "
                "the supplied analytics."
            )

        if environment is not None:

            expected = (
                environment.strip().upper(),
            )

            if (
                conversation_analytics.environments
                != expected
            ):

                raise ValueError(
                    "Conversation environment mismatch."
                )

        if (
            start_date is not None
            and start_date
            != conversation_analytics.period_start
        ):

            raise ValueError(
                "Conversation start date mismatch."
            )

        if (
            end_date is not None
            and end_date
            != conversation_analytics.period_end
        ):

            raise ValueError(
                "Conversation end date mismatch."
            )

    return build_copilot_studio_user_analytics(
        conversation_analytics=conversation_analytics,
        directory_records=_retrieve_directory_records(
            graph_client
        ),
               admin_department_reporting=admin_department_reporting,
           )


# ============================================================
# SECTION 30 - Employee Search
# ============================================================

def search_copilot_studio_employees(
    analytics: CopilotStudioUserAnalytics,
    query: str,
    *,
    department: str | None = None,
    limit: int = 25,
) -> tuple[CopilotStudioEmployeeUsage, ...]:

    if not isinstance(query, str):

        raise ValueError(
            "Employee search requires text."
        )

    normalized = " ".join(
        query.strip().casefold().split()
    )

    if not 2 <= len(normalized) <= MAX_SEARCH_LENGTH:

        raise ValueError(
            "Invalid employee search length."
        )

    if (
        type(limit) is not int
        or not 1 <= limit <= MAX_SEARCH_RESULTS
    ):

        raise ValueError(
            "Invalid employee search limit."
        )

    selected_department = None

    if department is not None:

        if not isinstance(department, str):

            raise ValueError(
                "Invalid department filter."
            )

        selected_department = _department_key(
            department
        )

        if not selected_department:

            raise ValueError(
                "Department filter cannot be empty."
            )

    terms = normalized.split()

    results: list[
        CopilotStudioEmployeeUsage
    ] = []

    for employee in analytics.employees:

        if (
            selected_department is not None
            and _department_key(employee.department)
            != selected_department
        ):
            continue

        searchable = " ".join(
            (
                employee.employee_name,
                employee.email or "",
                employee.department,
                employee.job_title or "",
            )
        ).casefold()

        if all(
            term in searchable
            for term in terms
        ):

            results.append(employee)

    results.sort(
        key=lambda item: (
            item.employee_name.casefold() != normalized,
            not item.employee_name.casefold().startswith(
                normalized
            ),
            item.employee_name.casefold(),
            item.employee_id,
        )
    )

    return tuple(
        results[:limit]
    )


# ============================================================
# SECTION 31 - Individual Employee Lookup
# ============================================================

def get_copilot_studio_employee(
    analytics: CopilotStudioUserAnalytics,
    *,
    employee_id: str,
) -> CopilotStudioEmployeeUsage | None:

    normalized_id = _object_id(
        employee_id
    )

    if normalized_id is None:

        raise ValueError(
            "Invalid employee identifier."
        )

    return next(
        (
            employee
            for employee in analytics.employees
            if employee.employee_id == normalized_id
        ),
        None,
    )