"""
AI Usage Pulse
Copilot Studio Agent Inventory Service

Data source:
    Microsoft Dataverse Web API

Supported environments:
    K-HUB-ENV
    PREPROD-COPILOT

Capabilities:
    Agent inventory
    Environment distribution
    Agent configuration status
    Provisioning analysis
    Publication history
    Language distribution
    Agent search
    Data quality reporting

This service performs read-only Dataverse operations.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable
from uuid import UUID

from app.integrations.dataverse_client import (
    DataverseClient,
    get_supported_environments,
)


# ============================================================
# SECTION 01 - Constants
# ============================================================

RECENT_ACTIVITY_DAYS = 30

MAX_SEARCH_LENGTH = 150

MAX_SEARCH_RESULTS = 100

AGENT_FIELDS = (
    "botid",
    "name",
    "schemaname",
    "statecode",
    "statuscode",
    "createdon",
    "modifiedon",
    "publishedon",
    "language",
    "ismanaged",
    "authenticationmode",
)

AGENT_STATES = {
    0: "Active",
    1: "Inactive",
}

PROVISIONING_STATUSES = {
    1: "Provisioned",
    2: "Deprovisioned",
    3: "Provisioning",
    4: "Provision Failed",
    5: "Missing License",
}


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioAgentError(RuntimeError):
    """Base agent inventory error."""


class CopilotStudioAgentValidationError(
    CopilotStudioAgentError
):
    """Invalid or inconsistent agent data."""


# ============================================================
# SECTION 03 - Agent Data Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgent:

    environment: str

    agent_id: str

    name: str

    schema_name: str | None

    state_code: int | None

    state: str

    status_code: int | None

    provisioning_status: str

    language_code: int | None

    authentication_mode: int | None

    is_managed: bool | None

    created_at: datetime | None

    modified_at: datetime | None

    published_at: datetime | None

    @property
    def identity(self) -> tuple[str, str]:

        return (
            self.environment,
            self.agent_id,
        )

    @property
    def is_active(self) -> bool:

        return self.state_code == 0

    @property
    def is_inactive(self) -> bool:

        return self.state_code == 1

    @property
    def has_publication_date(self) -> bool:

        return self.published_at is not None

    @property
    def is_provisioned(self) -> bool:

        return self.status_code == 1

    @property
    def has_provisioning_issue(self) -> bool:

        return self.status_code in (4, 5)


# ============================================================
# SECTION 04 - KPI Data Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentKpis:

    total_agents: int

    active_agents: int

    inactive_agents: int

    unknown_state_agents: int

    agents_with_publication_date: int

    agents_without_publication_date: int

    recently_created_agents: int

    recently_modified_agents: int

    provisioned_agents: int

    provisioning_agents: int

    deprovisioned_agents: int

    provisioning_failed_agents: int

    missing_license_agents: int

    unknown_provisioning_status_agents: int

    managed_agents: int

    unmanaged_agents: int

    unknown_management_agents: int

    active_percentage: float | None

    publication_date_percentage: float | None

    total_environments: int


# ============================================================
# SECTION 05 - Environment Summary
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEnvironmentSummary:

    environment: str

    total_agents: int

    active_agents: int

    inactive_agents: int

    unknown_state_agents: int

    agents_with_publication_date: int

    agents_without_publication_date: int

    recently_created_agents: int

    recently_modified_agents: int

    provisioning_issues: int

    active_percentage: float | None

    inventory_percentage: float | None

    latest_created_at: datetime | None

    latest_modified_at: datetime | None


# ============================================================
# SECTION 06 - Distribution Models
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentDistribution:

    label: str

    count: int

    percentage: float | None


@dataclass(frozen=True, slots=True)
class CopilotStudioLanguageDistribution:

    language_code: int | None

    count: int

    percentage: float | None


# ============================================================
# SECTION 07 - Data Quality Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentDataQuality:

    source_records: int

    accepted_records: int

    duplicate_records: int

    missing_names: int

    missing_schema_names: int

    missing_created_dates: int

    missing_modified_dates: int

    missing_language_codes: int

    unknown_states: int

    unknown_statuses: int

    environments_retrieved: int


# ============================================================
# SECTION 08 - Complete Inventory Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentInventory:

    generated_at: datetime

    recent_activity_days: int

    environments: tuple[str, ...]

    kpis: CopilotStudioAgentKpis

    environment_summary: tuple[
        CopilotStudioEnvironmentSummary,
        ...,
    ]

    state_distribution: tuple[
        CopilotStudioAgentDistribution,
        ...,
    ]

    provisioning_distribution: tuple[
        CopilotStudioAgentDistribution,
        ...,
    ]

    language_distribution: tuple[
        CopilotStudioLanguageDistribution,
        ...,
    ]

    agents: tuple[
        CopilotStudioAgent,
        ...,
    ]

    data_quality: CopilotStudioAgentDataQuality


# ============================================================
# SECTION 09 - Text Normalization
# ============================================================

def _optional_text(
    value: Any,
) -> str | None:

    if value is None:
        return None

    if not isinstance(value, str):

        raise CopilotStudioAgentValidationError(
            "Unexpected text field type."
        )

    normalized = value.strip()

    if not normalized:
        return None

    return normalized


def _normalize_agent_id(
    value: Any,
) -> str:

    if not isinstance(value, str):

        raise CopilotStudioAgentValidationError(
            "Missing or invalid agent identifier."
        )

    try:

        identifier = UUID(
            value.strip()
        )

    except (ValueError, AttributeError):

        raise CopilotStudioAgentValidationError(
            "Invalid agent identifier format."
        ) from None

    if identifier.int == 0:

        raise CopilotStudioAgentValidationError(
            "Empty agent identifier."
        )

    return str(identifier)


# ============================================================
# SECTION 10 - Numeric and Boolean Validation
# ============================================================

def _optional_integer(
    value: Any,
) -> int | None:

    if value is None:
        return None

    if type(value) is int:
        return value

    raise CopilotStudioAgentValidationError(
        "Unexpected integer field type."
    )


def _optional_boolean(
    value: Any,
) -> bool | None:

    if value is None:
        return None

    if type(value) is bool:
        return value

    raise CopilotStudioAgentValidationError(
        "Unexpected boolean field type."
    )


# ============================================================
# SECTION 11 - Timestamp Normalization
# ============================================================

def _parse_datetime(
    value: Any,
) -> datetime | None:

    if value is None:
        return None

    if not isinstance(value, str):

        raise CopilotStudioAgentValidationError(
            "Unexpected timestamp type."
        )

    value = value.strip()

    if not value:
        return None

    if value.endswith("Z"):

        value = value[:-1] + "+00:00"

    try:

        parsed = datetime.fromisoformat(
            value
        )

    except ValueError:

        raise CopilotStudioAgentValidationError(
            "Invalid Dataverse timestamp."
        ) from None

    if (
        parsed.tzinfo is None
        or parsed.utcoffset() is None
    ):

        raise CopilotStudioAgentValidationError(
            "Timezone information is required."
        )

    return parsed.astimezone(
        timezone.utc
    )


def _normalize_reference_time(
    value: datetime | None,
) -> datetime:

    if value is None:

        return datetime.now(
            timezone.utc
        )

    if (
        not isinstance(value, datetime)
        or value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise ValueError(
            "Timezone-aware reference time required."
        )

    return value.astimezone(
        timezone.utc
    )


# ============================================================
# SECTION 12 - Environment Validation
# ============================================================

def _resolve_environments(
    environment: str | None,
) -> tuple[str, ...]:

    supported = get_supported_environments()

    if environment is None:
        return supported

    if not isinstance(environment, str):

        raise ValueError(
            "Invalid Dataverse environment."
        )

    normalized = environment.strip().upper()

    if normalized not in supported:

        raise ValueError(
            "Unsupported Dataverse environment."
        )

    return (normalized,)


# ============================================================
# SECTION 13 - Agent Record Mapping
# ============================================================

def _map_agent(
    environment: str,
    record: dict[str, Any],
) -> CopilotStudioAgent:

    if not isinstance(record, dict):

        raise CopilotStudioAgentValidationError(
            "Invalid agent record."
        )

    agent_id = _normalize_agent_id(
        record.get("botid")
    )

    name = _optional_text(
        record.get("name")
    )

    schema_name = _optional_text(
        record.get("schemaname")
    )

    state_code = _optional_integer(
        record.get("statecode")
    )

    status_code = _optional_integer(
        record.get("statuscode")
    )

    language_code = _optional_integer(
        record.get("language")
    )

    authentication_mode = _optional_integer(
        record.get("authenticationmode")
    )

    is_managed = _optional_boolean(
        record.get("ismanaged")
    )

    created_at = _parse_datetime(
        record.get("createdon")
    )

    modified_at = _parse_datetime(
        record.get("modifiedon")
    )

    published_at = _parse_datetime(
        record.get("publishedon")
    )

    return CopilotStudioAgent(
        environment=environment,
        agent_id=agent_id,
        name=name or "Unnamed agent",
        schema_name=schema_name,
        state_code=state_code,
        state=AGENT_STATES.get(
            state_code,
            "Unknown",
        ),
        status_code=status_code,
        provisioning_status=PROVISIONING_STATUSES.get(
            status_code,
            "Unknown",
        ),
        language_code=language_code,
        authentication_mode=authentication_mode,
        is_managed=is_managed,
        created_at=created_at,
        modified_at=modified_at,
        published_at=published_at,
    )


# ============================================================
# SECTION 14 - Calculation Utilities
# ============================================================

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


def _is_recent(
    value: datetime | None,
    reference_time: datetime,
) -> bool:

    if value is None:
        return False

    start = reference_time - timedelta(
        days=RECENT_ACTIVITY_DAYS
    )

    return start <= value <= reference_time


def _latest_date(
    values: Iterable[datetime | None],
) -> datetime | None:

    return max(
        (
            value
            for value in values
            if value is not None
        ),
        default=None,
    )


# ============================================================
# SECTION 15 - KPI Calculations
# ============================================================

def _build_kpis(
    agents: tuple[CopilotStudioAgent, ...],
    environments: tuple[str, ...],
    reference_time: datetime,
) -> CopilotStudioAgentKpis:

    total = len(agents)

    active = sum(
        agent.is_active
        for agent in agents
    )

    inactive = sum(
        agent.is_inactive
        for agent in agents
    )

    published = sum(
        agent.has_publication_date
        for agent in agents
    )

    created = sum(
        _is_recent(
            agent.created_at,
            reference_time,
        )
        for agent in agents
    )

    modified = sum(
        _is_recent(
            agent.modified_at,
            reference_time,
        )
        for agent in agents
    )

    statuses = Counter(
        agent.status_code
        for agent in agents
    )

    managed = sum(
        agent.is_managed is True
        for agent in agents
    )

    unmanaged = sum(
        agent.is_managed is False
        for agent in agents
    )

    known_status_count = sum(
        statuses[code]
        for code in PROVISIONING_STATUSES
    )

    return CopilotStudioAgentKpis(
        total_agents=total,
        active_agents=active,
        inactive_agents=inactive,
        unknown_state_agents=(
            total - active - inactive
        ),
        agents_with_publication_date=published,
        agents_without_publication_date=(
            total - published
        ),
        recently_created_agents=created,
        recently_modified_agents=modified,
        provisioned_agents=statuses[1],
        provisioning_agents=statuses[3],
        deprovisioned_agents=statuses[2],
        provisioning_failed_agents=statuses[4],
        missing_license_agents=statuses[5],
        unknown_provisioning_status_agents=(
            total - known_status_count
        ),
        managed_agents=managed,
        unmanaged_agents=unmanaged,
        unknown_management_agents=(
            total - managed - unmanaged
        ),
        active_percentage=_percentage(
            active,
            total,
        ),
        publication_date_percentage=_percentage(
            published,
            total,
        ),
        total_environments=len(environments),
    )


# ============================================================
# SECTION 16 - Environment Distribution
# ============================================================

def _build_environment_summary(
    agents: tuple[CopilotStudioAgent, ...],
    environments: tuple[str, ...],
    reference_time: datetime,
) -> tuple[CopilotStudioEnvironmentSummary, ...]:

    summaries: list[
        CopilotStudioEnvironmentSummary
    ] = []

    for environment in environments:

        members = tuple(
            agent
            for agent in agents
            if agent.environment == environment
        )

        total = len(members)

        active = sum(
            agent.is_active
            for agent in members
        )

        inactive = sum(
            agent.is_inactive
            for agent in members
        )

        published = sum(
            agent.has_publication_date
            for agent in members
        )

        created = sum(
            _is_recent(
                agent.created_at,
                reference_time,
            )
            for agent in members
        )

        modified = sum(
            _is_recent(
                agent.modified_at,
                reference_time,
            )
            for agent in members
        )

        issues = sum(
            agent.has_provisioning_issue
            for agent in members
        )

        summaries.append(
            CopilotStudioEnvironmentSummary(
                environment=environment,
                total_agents=total,
                active_agents=active,
                inactive_agents=inactive,
                unknown_state_agents=(
                    total - active - inactive
                ),
                agents_with_publication_date=published,
                agents_without_publication_date=(
                    total - published
                ),
                recently_created_agents=created,
                recently_modified_agents=modified,
                provisioning_issues=issues,
                active_percentage=_percentage(
                    active,
                    total,
                ),
                inventory_percentage=_percentage(
                    total,
                    len(agents),
                ),
                latest_created_at=_latest_date(
                    agent.created_at
                    for agent in members
                ),
                latest_modified_at=_latest_date(
                    agent.modified_at
                    for agent in members
                ),
            )
        )

    return tuple(summaries)


# ============================================================
# SECTION 17 - Agent Status Distribution
# ============================================================

def _build_distribution(
    values: Iterable[str],
) -> tuple[CopilotStudioAgentDistribution, ...]:

    counts = Counter(values)

    total = sum(counts.values())

    return tuple(
        CopilotStudioAgentDistribution(
            label=label,
            count=count,
            percentage=_percentage(
                count,
                total,
            ),
        )
        for label, count in sorted(
            counts.items(),
            key=lambda item: (
                -item[1],
                item[0].casefold(),
            ),
        )
    )


# ============================================================
# SECTION 18 - Language Distribution
# ============================================================

def _build_language_distribution(
    agents: tuple[CopilotStudioAgent, ...],
) -> tuple[CopilotStudioLanguageDistribution, ...]:

    counts = Counter(
        agent.language_code
        for agent in agents
    )

    total = len(agents)

    return tuple(
        CopilotStudioLanguageDistribution(
            language_code=code,
            count=count,
            percentage=_percentage(
                count,
                total,
            ),
        )
        for code, count in sorted(
            counts.items(),
            key=lambda item: (
                -item[1],
                item[0] is None,
                item[0] or 0,
            ),
        )
    )


# ============================================================
# SECTION 19 - Inventory Construction
# ============================================================

def build_copilot_studio_agent_inventory(
    records: Iterable[
        tuple[str, dict[str, Any]]
    ],
    *,
    environments: tuple[str, ...],
    reference_time: datetime | None = None,
) -> CopilotStudioAgentInventory:

    current_time = _normalize_reference_time(
        reference_time
    )

    supported = get_supported_environments()

    if not environments:

        raise ValueError(
            "At least one environment is required."
        )

    if len(set(environments)) != len(environments):

        raise ValueError(
            "Duplicate inventory environments."
        )

    if any(
        environment not in supported
        for environment in environments
    ):

        raise ValueError(
            "Unsupported inventory environment."
        )

    unique_agents: dict[
        tuple[str, str],
        CopilotStudioAgent,
    ] = {}

    source_records = 0

    duplicate_records = 0

    missing_names = 0

    for environment, record in records:

        source_records += 1

        if environment not in environments:

            raise CopilotStudioAgentValidationError(
                "Unexpected agent environment."
            )

        agent = _map_agent(
            environment,
            record,
        )

        existing = unique_agents.get(
            agent.identity
        )

        if existing is not None:

            if existing != agent:

                raise CopilotStudioAgentValidationError(
                    "Conflicting agent inventory records."
                )

            duplicate_records += 1

            continue

        if _optional_text(
            record.get("name")
        ) is None:

            missing_names += 1

        unique_agents[agent.identity] = agent

    agents = tuple(
        sorted(
            unique_agents.values(),
            key=lambda agent: (
                agent.environment.casefold(),
                agent.name.casefold(),
                agent.agent_id,
            ),
        )
    )

    kpis = _build_kpis(
        agents,
        environments,
        current_time,
    )

    environment_summary = (
        _build_environment_summary(
            agents,
            environments,
            current_time,
        )
    )

    state_distribution = _build_distribution(
        agent.state
        for agent in agents
    )

    provisioning_distribution = (
        _build_distribution(
            agent.provisioning_status
            for agent in agents
        )
    )

    language_distribution = (
        _build_language_distribution(
            agents
        )
    )

    data_quality = CopilotStudioAgentDataQuality(
        source_records=source_records,
        accepted_records=len(agents),
        duplicate_records=duplicate_records,
        missing_names=missing_names,
        missing_schema_names=sum(
            agent.schema_name is None
            for agent in agents
        ),
        missing_created_dates=sum(
            agent.created_at is None
            for agent in agents
        ),
        missing_modified_dates=sum(
            agent.modified_at is None
            for agent in agents
        ),
        missing_language_codes=sum(
            agent.language_code is None
            for agent in agents
        ),
        unknown_states=kpis.unknown_state_agents,
        unknown_statuses=(
            kpis.unknown_provisioning_status_agents
        ),
        environments_retrieved=len(environments),
    )

    return CopilotStudioAgentInventory(
        generated_at=current_time,
        recent_activity_days=RECENT_ACTIVITY_DAYS,
        environments=environments,
        kpis=kpis,
        environment_summary=environment_summary,
        state_distribution=state_distribution,
        provisioning_distribution=(
            provisioning_distribution
        ),
        language_distribution=language_distribution,
        agents=agents,
        data_quality=data_quality,
    )


# ============================================================
# SECTION 20 - Live Dataverse Retrieval
# ============================================================

def _retrieve_agent_records(
    environments: tuple[str, ...],
) -> Iterable[tuple[str, dict[str, Any]]]:

    for environment in environments:

        with DataverseClient(
            environment
        ) as client:

            for record in client.iter_agents(
                fields=AGENT_FIELDS,
            ):

                yield environment, record


def get_copilot_studio_agent_inventory(
    *,
    environment: str | None = None,
) -> CopilotStudioAgentInventory:

    environments = _resolve_environments(
        environment
    )

    return build_copilot_studio_agent_inventory(
        _retrieve_agent_records(
            environments
        ),
        environments=environments,
    )


# ============================================================
# SECTION 21 - Agent Search
# ============================================================

def search_copilot_studio_agents(
    inventory: CopilotStudioAgentInventory,
    query: str,
    *,
    environment: str | None = None,
    limit: int = 25,
) -> tuple[CopilotStudioAgent, ...]:

    if not isinstance(query, str):

        raise ValueError(
            "Agent search query must be text."
        )

    normalized = " ".join(
        query.strip().casefold().split()
    )

    if len(normalized) < 2:

        raise ValueError(
            "Agent search requires at least two characters."
        )

    if len(normalized) > MAX_SEARCH_LENGTH:

        raise ValueError(
            "Agent search query is too long."
        )

    if (
        type(limit) is not int
        or not 1 <= limit <= MAX_SEARCH_RESULTS
    ):

        raise ValueError(
            "Invalid agent search result limit."
        )

    environments = _resolve_environments(
        environment
    )

    terms = normalized.split()

    results: list[CopilotStudioAgent] = []

    for agent in inventory.agents:

        if agent.environment not in environments:
            continue

        search_text = " ".join(
            (
                agent.name,
                agent.schema_name or "",
                agent.agent_id,
            )
        ).casefold()

        if all(
            term in search_text
            for term in terms
        ):

            results.append(agent)

    results.sort(
        key=lambda agent: (
            agent.name.casefold() != normalized,
            not agent.name.casefold().startswith(
                normalized
            ),
            agent.name.casefold(),
            agent.environment,
            agent.agent_id,
        )
    )

    return tuple(
        results[:limit]
    )


# ============================================================
# SECTION 22 - Individual Agent Lookup
# ============================================================

def get_copilot_studio_agent(
    inventory: CopilotStudioAgentInventory,
    *,
    environment: str,
    agent_id: str,
) -> CopilotStudioAgent | None:

    normalized_environment = (
        _resolve_environments(
            environment
        )[0]
    )

    normalized_id = _normalize_agent_id(
        agent_id
    )

    for agent in inventory.agents:

        if (
            agent.environment == normalized_environment
            and agent.agent_id == normalized_id
        ):

            return agent

    return None