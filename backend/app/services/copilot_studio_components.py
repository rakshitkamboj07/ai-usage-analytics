"""
AI Usage Pulse
Copilot Studio Components and Topics Service

Source:
    Microsoft Dataverse Web API

Resources:
    botcomponents
    bots

Capabilities:
    Agent component inventory
    Topic inventory
    Agent-wise component distribution
    Environment-wise component distribution
    Knowledge source inventory
    Component configuration status
    Data quality reporting

All Dataverse operations are read-only.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable
from uuid import UUID

from app.integrations.dataverse_client import (
    DataverseClient,
    get_supported_environments,
)

from app.services.copilot_studio_agents import (
    CopilotStudioAgentInventory,
    get_copilot_studio_agent_inventory,
)


# ============================================================
# SECTION 01 - Constants
# ============================================================

RECENT_MODIFICATION_DAYS = 30

MAX_SEARCH_LENGTH = 150

MAX_SEARCH_RESULTS = 100

COMPONENT_FIELDS = (
    "botcomponentid",
    "name",
    "schemaname",
    "componenttype",
    "statecode",
    "statuscode",
    "createdon",
    "modifiedon",
    "language",
    "_parentbotid_value",
    "_parentbotcomponentid_value",
)

COMPONENT_TYPES = {
    0: "Topic",
    1: "Skill",
    2: "Bot Variable",
    3: "Bot Entity",
    4: "Dialog",
    5: "Trigger",
    6: "Language Understanding",
    7: "Language Generation",
    8: "Dialog Schema",
    9: "Topic V2",
    10: "Bot Translations V2",
    11: "Bot Entity V2",
    12: "Bot Variable V2",
    13: "Skill V2",
    14: "File Attachment",
    15: "Custom GPT",
    16: "Knowledge Source",
    17: "External Trigger",
    18: "Copilot Settings",
    19: "Test Case",
    20: "Custom Metric Definition",
}

COMPONENT_STATES = {
    0: "Active",
    1: "Inactive",
}

TOPIC_TYPES = frozenset({0, 9})

SKILL_TYPES = frozenset({1, 13})

VARIABLE_TYPES = frozenset({2, 12})

ENTITY_TYPES = frozenset({3, 11})

TRIGGER_TYPES = frozenset({5, 17})

KNOWLEDGE_SOURCE_TYPES = frozenset({16})


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioComponentError(RuntimeError):
    """Base component inventory exception."""


class CopilotStudioComponentValidationError(
    CopilotStudioComponentError
):
    """Invalid or inconsistent component data."""


# ============================================================
# SECTION 03 - Component Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioComponent:

    environment: str

    component_id: str

    name: str

    schema_name: str | None

    component_type: int | None

    component_type_name: str

    agent_id: str | None

    agent_name: str | None

    parent_component_id: str | None

    state_code: int | None

    state: str

    status_code: int | None

    language_code: int | None

    created_at: datetime | None

    modified_at: datetime | None

    @property
    def identity(self) -> tuple[str, str]:

        return (
            self.environment,
            self.component_id,
        )

    @property
    def is_topic(self) -> bool:

        return self.component_type in TOPIC_TYPES

    @property
    def is_active(self) -> bool:

        return self.state_code == 0

    @property
    def is_inactive(self) -> bool:

        return self.state_code == 1

    @property
    def is_knowledge_source(self) -> bool:

        return (
            self.component_type
            in KNOWLEDGE_SOURCE_TYPES
        )

    @property
    def is_skill(self) -> bool:

        return self.component_type in SKILL_TYPES

    @property
    def is_trigger(self) -> bool:

        return self.component_type in TRIGGER_TYPES

    @property
    def is_variable(self) -> bool:

        return self.component_type in VARIABLE_TYPES

    @property
    def is_entity(self) -> bool:

        return self.component_type in ENTITY_TYPES

    @property
    def has_agent_mapping(self) -> bool:

        return (
            self.agent_id is not None
            and self.agent_name is not None
        )


# ============================================================
# SECTION 04 - Component KPIs
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioComponentKpis:

    total_components: int

    active_components: int

    inactive_components: int

    unknown_state_components: int

    total_topics: int

    active_topics: int

    inactive_topics: int

    unknown_state_topics: int

    classic_topics: int

    v2_topics: int

    knowledge_sources: int

    skills: int

    triggers: int

    variables: int

    entities: int

    dialogs: int

    custom_gpts: int

    file_attachments: int

    test_cases: int

    recently_modified_components: int

    recently_modified_topics: int

    agents_with_components: int

    agents_without_components: int

    agents_with_topics: int

    agents_without_topics: int

    agents_with_knowledge_sources: int

    active_topic_percentage: float | None

    active_component_percentage: float | None

    average_topics_per_agent: float | None

    average_components_per_agent: float | None


# ============================================================
# SECTION 05 - Agent Component Summary
# ============================================================

@dataclass(frozen=True, slots=True)
class AgentComponentSummary:

    environment: str

    agent_id: str

    agent_name: str

    total_components: int

    active_components: int

    inactive_components: int

    total_topics: int

    active_topics: int

    inactive_topics: int

    knowledge_sources: int

    skills: int

    triggers: int

    variables: int

    entities: int

    recently_modified_topics: int

    active_topic_percentage: float | None

    latest_modified_at: datetime | None


# ============================================================
# SECTION 06 - Environment Component Summary
# ============================================================

@dataclass(frozen=True, slots=True)
class EnvironmentComponentSummary:

    environment: str

    total_agents: int

    total_components: int

    active_components: int

    inactive_components: int

    total_topics: int

    active_topics: int

    inactive_topics: int

    knowledge_sources: int

    skills: int

    triggers: int

    variables: int

    entities: int

    mapped_components: int

    unmapped_components: int

    active_topic_percentage: float | None

    component_percentage: float | None


# ============================================================
# SECTION 07 - Component Type Distribution
# ============================================================

@dataclass(frozen=True, slots=True)
class ComponentTypeDistribution:

    component_type: int | None

    label: str

    count: int

    percentage: float | None


# ============================================================
# SECTION 08 - Data Quality
# ============================================================

@dataclass(frozen=True, slots=True)
class ComponentDataQuality:

    source_records: int

    accepted_records: int

    duplicate_records: int

    missing_names: int

    missing_schema_names: int

    missing_agent_ids: int

    unmatched_agent_ids: int

    mapped_components: int

    missing_modified_dates: int

    unknown_component_types: int

    unknown_states: int

    environments_retrieved: int


# ============================================================
# SECTION 09 - Complete Inventory
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioComponentInventory:

    generated_at: datetime

    environments: tuple[str, ...]

    recent_modification_days: int

    kpis: CopilotStudioComponentKpis

    environment_summary: tuple[
        EnvironmentComponentSummary,
        ...,
    ]

    agent_summary: tuple[
        AgentComponentSummary,
        ...,
    ]

    component_distribution: tuple[
        ComponentTypeDistribution,
        ...,
    ]

    components: tuple[
        CopilotStudioComponent,
        ...,
    ]

    topics: tuple[
        CopilotStudioComponent,
        ...,
    ]

    data_quality: ComponentDataQuality


# ============================================================
# SECTION 10 - Validation Utilities
# ============================================================

def _optional_text(
    value: Any,
) -> str | None:

    if value is None:
        return None

    if not isinstance(value, str):

        raise CopilotStudioComponentValidationError(
            "Invalid component text value."
        )

    return value.strip() or None


def _optional_integer(
    value: Any,
) -> int | None:

    if value is None:
        return None

    if type(value) is not int:

        raise CopilotStudioComponentValidationError(
            "Invalid component numeric value."
        )

    return value


def _normalize_id(
    value: Any,
    *,
    required: bool = False,
) -> str | None:

    if value is None or value == "":

        if required:

            raise CopilotStudioComponentValidationError(
                "Required component identifier missing."
            )

        return None

    if not isinstance(value, str):

        raise CopilotStudioComponentValidationError(
            "Invalid component identifier type."
        )

    try:

        identifier = UUID(
            value.strip()
        )

    except ValueError:

        raise CopilotStudioComponentValidationError(
            "Invalid component identifier format."
        ) from None

    if identifier.int == 0:

        raise CopilotStudioComponentValidationError(
            "Empty component identifier."
        )

    return str(identifier)


def _parse_datetime(
    value: Any,
) -> datetime | None:

    if value is None:
        return None

    if not isinstance(value, str):

        raise CopilotStudioComponentValidationError(
            "Invalid component timestamp type."
        )

    value = value.strip()

    if not value:
        return None

    if value.endswith("Z"):

        value = value[:-1] + "+00:00"

    try:

        parsed = datetime.fromisoformat(value)

    except ValueError:

        raise CopilotStudioComponentValidationError(
            "Invalid component timestamp."
        ) from None

    if (
        parsed.tzinfo is None
        or parsed.utcoffset() is None
    ):

        raise CopilotStudioComponentValidationError(
            "Timezone-aware timestamp required."
        )

    return parsed.astimezone(timezone.utc)


def _reference_time(
    value: datetime | None,
) -> datetime:

    if value is None:

        return datetime.now(timezone.utc)

    if (
        not isinstance(value, datetime)
        or value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise ValueError(
            "Timezone-aware reference time required."
        )

    return value.astimezone(timezone.utc)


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


def _average(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator <= 0:
        return None

    return round(
        numerator / denominator,
        2,
    )


def _is_recent(
    value: datetime | None,
    reference_time: datetime,
) -> bool:

    if value is None:
        return False

    start = reference_time - timedelta(
        days=RECENT_MODIFICATION_DAYS
    )

    return start <= value <= reference_time


# ============================================================
# SECTION 11 - Environment Validation
# ============================================================

def _resolve_environments(
    environment: str | None,
) -> tuple[str, ...]:

    supported = get_supported_environments()

    if environment is None:
        return supported

    if not isinstance(environment, str):

        raise ValueError(
            "Invalid environment."
        )

    normalized = environment.strip().upper()

    if normalized not in supported:

        raise ValueError(
            "Unsupported Dataverse environment."
        )

    return (normalized,)


# ============================================================
# SECTION 12 - Component Record Mapping
# ============================================================

def _map_component(
    environment: str,
    record: dict[str, Any],
    agent_lookup: dict[tuple[str, str], str],
) -> CopilotStudioComponent:

    if not isinstance(record, dict):

        raise CopilotStudioComponentValidationError(
            "Invalid component record."
        )

    component_id = _normalize_id(
        record.get("botcomponentid"),
        required=True,
    )

    if component_id is None:

        raise CopilotStudioComponentValidationError(
            "Component identifier unavailable."
        )

    agent_id = _normalize_id(
        record.get("_parentbotid_value")
    )

    parent_component_id = _normalize_id(
        record.get(
            "_parentbotcomponentid_value"
        )
    )

    agent_name = (
        agent_lookup.get(
            (environment, agent_id)
        )
        if agent_id is not None
        else None
    )

    component_type = _optional_integer(
        record.get("componenttype")
    )

    state_code = _optional_integer(
        record.get("statecode")
    )

    return CopilotStudioComponent(
        environment=environment,
        component_id=component_id,
        name=(
            _optional_text(record.get("name"))
            or "Unnamed component"
        ),
        schema_name=_optional_text(
            record.get("schemaname")
        ),
        component_type=component_type,
        component_type_name=COMPONENT_TYPES.get(
            component_type,
            "Unknown",
        ),
        agent_id=agent_id,
        agent_name=agent_name,
        parent_component_id=parent_component_id,
        state_code=state_code,
        state=COMPONENT_STATES.get(
            state_code,
            "Unknown",
        ),
        status_code=_optional_integer(
            record.get("statuscode")
        ),
        language_code=_optional_integer(
            record.get("language")
        ),
        created_at=_parse_datetime(
            record.get("createdon")
        ),
        modified_at=_parse_datetime(
            record.get("modifiedon")
        ),
    )


# ============================================================
# SECTION 13 - KPI Calculation
# ============================================================

def _build_kpis(
    components: tuple[CopilotStudioComponent, ...],
    agent_inventory: CopilotStudioAgentInventory,
    reference_time: datetime,
) -> CopilotStudioComponentKpis:

    topics = [
        item
        for item in components
        if item.is_topic
    ]

    total = len(components)

    total_topics = len(topics)

    total_agents = len(agent_inventory.agents)

    active = sum(
        item.is_active
        for item in components
    )

    inactive = sum(
        item.is_inactive
        for item in components
    )

    active_topics = sum(
        item.is_active
        for item in topics
    )

    inactive_topics = sum(
        item.is_inactive
        for item in topics
    )

    counts = Counter(
        item.component_type
        for item in components
    )

    mapped = [
        item
        for item in components
        if item.has_agent_mapping
    ]

    mapped_topics = [
        item
        for item in mapped
        if item.is_topic
    ]

    component_agents = {
        (item.environment, item.agent_id)
        for item in mapped
    }

    topic_agents = {
        (item.environment, item.agent_id)
        for item in mapped_topics
    }

    knowledge_agents = {
        (item.environment, item.agent_id)
        for item in mapped
        if item.is_knowledge_source
    }

    return CopilotStudioComponentKpis(
        total_components=total,
        active_components=active,
        inactive_components=inactive,
        unknown_state_components=(
            total - active - inactive
        ),
        total_topics=total_topics,
        active_topics=active_topics,
        inactive_topics=inactive_topics,
        unknown_state_topics=(
            total_topics
            - active_topics
            - inactive_topics
        ),
        classic_topics=counts[0],
        v2_topics=counts[9],
        knowledge_sources=counts[16],
        skills=counts[1] + counts[13],
        triggers=counts[5] + counts[17],
        variables=counts[2] + counts[12],
        entities=counts[3] + counts[11],
        dialogs=counts[4],
        custom_gpts=counts[15],
        file_attachments=counts[14],
        test_cases=counts[19],
        recently_modified_components=sum(
            _is_recent(
                item.modified_at,
                reference_time,
            )
            for item in components
        ),
        recently_modified_topics=sum(
            _is_recent(
                item.modified_at,
                reference_time,
            )
            for item in topics
        ),
        agents_with_components=len(
            component_agents
        ),
        agents_without_components=(
            total_agents - len(component_agents)
        ),
        agents_with_topics=len(topic_agents),
        agents_without_topics=(
            total_agents - len(topic_agents)
        ),
        agents_with_knowledge_sources=len(
            knowledge_agents
        ),
        active_topic_percentage=_percentage(
            active_topics,
            total_topics,
        ),
        active_component_percentage=_percentage(
            active,
            total,
        ),
        average_topics_per_agent=_average(
            len(mapped_topics),
            total_agents,
        ),
        average_components_per_agent=_average(
            len(mapped),
            total_agents,
        ),
    )


# ============================================================
# SECTION 14 - Agent-Wise Component Summary
# ============================================================

def _build_agent_summary(
    components: tuple[CopilotStudioComponent, ...],
    inventory: CopilotStudioAgentInventory,
    reference_time: datetime,
) -> tuple[AgentComponentSummary, ...]:

    grouped: dict[
        tuple[str, str],
        list[CopilotStudioComponent],
    ] = defaultdict(list)

    for component in components:

        if (
            component.agent_id is not None
            and component.has_agent_mapping
        ):

            grouped[
                (
                    component.environment,
                    component.agent_id,
                )
            ].append(component)

    result: list[AgentComponentSummary] = []

    for agent in inventory.agents:

        members = grouped.get(
            agent.identity,
            [],
        )

        topics = [
            item
            for item in members
            if item.is_topic
        ]

        active_topics = sum(
            item.is_active
            for item in topics
        )

        result.append(
            AgentComponentSummary(
                environment=agent.environment,
                agent_id=agent.agent_id,
                agent_name=agent.name,
                total_components=len(members),
                active_components=sum(
                    item.is_active
                    for item in members
                ),
                inactive_components=sum(
                    item.is_inactive
                    for item in members
                ),
                total_topics=len(topics),
                active_topics=active_topics,
                inactive_topics=sum(
                    item.is_inactive
                    for item in topics
                ),
                knowledge_sources=sum(
                    item.is_knowledge_source
                    for item in members
                ),
                skills=sum(
                    item.is_skill
                    for item in members
                ),
                triggers=sum(
                    item.is_trigger
                    for item in members
                ),
                variables=sum(
                    item.is_variable
                    for item in members
                ),
                entities=sum(
                    item.is_entity
                    for item in members
                ),
                recently_modified_topics=sum(
                    _is_recent(
                        item.modified_at,
                        reference_time,
                    )
                    for item in topics
                ),
                active_topic_percentage=_percentage(
                    active_topics,
                    len(topics),
                ),
                latest_modified_at=max(
                    (
                        item.modified_at
                        for item in members
                        if item.modified_at is not None
                    ),
                    default=None,
                ),
            )
        )

    return tuple(
        sorted(
            result,
            key=lambda item: (
                -item.total_topics,
                -item.total_components,
                item.agent_name.casefold(),
                item.environment,
                item.agent_id,
            ),
        )
    )


# ============================================================
# SECTION 15 - Environment-Wise Summary
# ============================================================

def _build_environment_summary(
    components: tuple[CopilotStudioComponent, ...],
    inventory: CopilotStudioAgentInventory,
) -> tuple[EnvironmentComponentSummary, ...]:

    result: list[EnvironmentComponentSummary] = []

    for environment in inventory.environments:

        members = [
            item
            for item in components
            if item.environment == environment
        ]

        topics = [
            item
            for item in members
            if item.is_topic
        ]

        active_topics = sum(
            item.is_active
            for item in topics
        )

        mapped = sum(
            item.has_agent_mapping
            for item in members
        )

        result.append(
            EnvironmentComponentSummary(
                environment=environment,
                total_agents=sum(
                    agent.environment == environment
                    for agent in inventory.agents
                ),
                total_components=len(members),
                active_components=sum(
                    item.is_active
                    for item in members
                ),
                inactive_components=sum(
                    item.is_inactive
                    for item in members
                ),
                total_topics=len(topics),
                active_topics=active_topics,
                inactive_topics=sum(
                    item.is_inactive
                    for item in topics
                ),
                knowledge_sources=sum(
                    item.is_knowledge_source
                    for item in members
                ),
                skills=sum(
                    item.is_skill
                    for item in members
                ),
                triggers=sum(
                    item.is_trigger
                    for item in members
                ),
                variables=sum(
                    item.is_variable
                    for item in members
                ),
                entities=sum(
                    item.is_entity
                    for item in members
                ),
                mapped_components=mapped,
                unmapped_components=(
                    len(members) - mapped
                ),
                active_topic_percentage=_percentage(
                    active_topics,
                    len(topics),
                ),
                component_percentage=_percentage(
                    len(members),
                    len(components),
                ),
            )
        )

    return tuple(result)


# ============================================================
# SECTION 16 - Component Type Distribution
# ============================================================

def _build_distribution(
    components: tuple[CopilotStudioComponent, ...],
) -> tuple[ComponentTypeDistribution, ...]:

    counts = Counter(
        item.component_type
        for item in components
    )

    return tuple(
        ComponentTypeDistribution(
            component_type=code,
            label=COMPONENT_TYPES.get(
                code,
                "Unknown",
            ),
            count=count,
            percentage=_percentage(
                count,
                len(components),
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
# SECTION 17 - Complete Inventory Construction
# ============================================================

def build_copilot_studio_component_inventory(
    records: Iterable[
        tuple[str, dict[str, Any]]
    ],
    *,
    agent_inventory: CopilotStudioAgentInventory,
    reference_time: datetime | None = None,
) -> CopilotStudioComponentInventory:

    current_time = _reference_time(
        reference_time
    )

    environments = agent_inventory.environments

    if not environments:

        raise ValueError(
            "Agent inventory environments missing."
        )

    agent_lookup = {
        agent.identity: agent.name
        for agent in agent_inventory.agents
    }

    if len(agent_lookup) != len(
        agent_inventory.agents
    ):

        raise CopilotStudioComponentValidationError(
            "Duplicate agent references."
        )

    unique: dict[
        tuple[str, str],
        CopilotStudioComponent,
    ] = {}

    source_records = 0

    duplicate_records = 0

    missing_names = 0

    for environment, record in records:

        source_records += 1

        if environment not in environments:

            raise CopilotStudioComponentValidationError(
                "Unexpected component environment."
            )

        component = _map_component(
            environment,
            record,
            agent_lookup,
        )

        existing = unique.get(
            component.identity
        )

        if existing is not None:

            if existing != component:

                raise CopilotStudioComponentValidationError(
                    "Conflicting component records."
                )

            duplicate_records += 1

            continue

        if _optional_text(
            record.get("name")
        ) is None:

            missing_names += 1

        unique[component.identity] = component

    components = tuple(
        sorted(
            unique.values(),
            key=lambda item: (
                item.environment,
                (item.agent_name or "").casefold(),
                item.component_type_name,
                item.name.casefold(),
                item.component_id,
            ),
        )
    )

    topics = tuple(
        item
        for item in components
        if item.is_topic
    )

    data_quality = ComponentDataQuality(
        source_records=source_records,
        accepted_records=len(components),
        duplicate_records=duplicate_records,
        missing_names=missing_names,
        missing_schema_names=sum(
            item.schema_name is None
            for item in components
        ),
        missing_agent_ids=sum(
            item.agent_id is None
            for item in components
        ),
        unmatched_agent_ids=sum(
            item.agent_id is not None
            and not item.has_agent_mapping
            for item in components
        ),
        mapped_components=sum(
            item.has_agent_mapping
            for item in components
        ),
        missing_modified_dates=sum(
            item.modified_at is None
            for item in components
        ),
        unknown_component_types=sum(
            item.component_type not in COMPONENT_TYPES
            for item in components
        ),
        unknown_states=sum(
            item.state_code not in COMPONENT_STATES
            for item in components
        ),
        environments_retrieved=len(environments),
    )

    return CopilotStudioComponentInventory(
        generated_at=current_time,
        environments=environments,
        recent_modification_days=(
            RECENT_MODIFICATION_DAYS
        ),
        kpis=_build_kpis(
            components,
            agent_inventory,
            current_time,
        ),
        environment_summary=_build_environment_summary(
            components,
            agent_inventory,
        ),
        agent_summary=_build_agent_summary(
            components,
            agent_inventory,
            current_time,
        ),
        component_distribution=_build_distribution(
            components
        ),
        components=components,
        topics=topics,
        data_quality=data_quality,
    )


# ============================================================
# SECTION 18 - Live Dataverse Retrieval
# ============================================================

def _retrieve_component_records(
    environments: tuple[str, ...],
) -> Iterable[tuple[str, dict[str, Any]]]:

    for environment in environments:

        with DataverseClient(
            environment
        ) as client:

            for record in client.iter_bot_components(
                fields=COMPONENT_FIELDS,
            ):

                yield environment, record


def get_copilot_studio_component_inventory(
    *,
    environment: str | None = None,
    agent_inventory: CopilotStudioAgentInventory | None = None,
) -> CopilotStudioComponentInventory:

    if agent_inventory is None:

        agent_inventory = (
            get_copilot_studio_agent_inventory(
                environment=environment
            )
        )

    environments = agent_inventory.environments

    if environment is not None:

        requested = _resolve_environments(
            environment
        )

        if requested != environments:

            raise ValueError(
                "Agent inventory and requested "
                "environment do not match."
            )

    return build_copilot_studio_component_inventory(
        _retrieve_component_records(
            environments
        ),
        agent_inventory=agent_inventory,
    )


# ============================================================
# SECTION 19 - Component and Topic Search
# ============================================================

def search_copilot_studio_components(
    inventory: CopilotStudioComponentInventory,
    query: str,
    *,
    environment: str | None = None,
    agent_id: str | None = None,
    topics_only: bool = False,
    limit: int = 25,
) -> tuple[CopilotStudioComponent, ...]:

    if not isinstance(query, str):

        raise ValueError(
            "Component search requires text."
        )

    normalized = " ".join(
        query.strip().casefold().split()
    )

    if not 2 <= len(normalized) <= MAX_SEARCH_LENGTH:

        raise ValueError(
            "Invalid component search length."
        )

    if (
        type(limit) is not int
        or not 1 <= limit <= MAX_SEARCH_RESULTS
    ):

        raise ValueError(
            "Invalid component search limit."
        )

    if type(topics_only) is not bool:

        raise ValueError(
            "Invalid topic filter."
        )

    environments = _resolve_environments(
        environment
    )

    if agent_id is not None and environment is None:

        raise ValueError(
            "Agent filtering requires an environment."
        )

    normalized_agent = (
        _normalize_id(
            agent_id,
            required=True,
        )
        if agent_id is not None
        else None
    )

    terms = normalized.split()

    source = (
        inventory.topics
        if topics_only
        else inventory.components
    )

    matches: list[CopilotStudioComponent] = []

    for item in source:

        if item.environment not in environments:
            continue

        if (
            normalized_agent is not None
            and item.agent_id != normalized_agent
        ):
            continue

        text = " ".join(
            (
                item.name,
                item.schema_name or "",
                item.agent_name or "",
                item.component_type_name,
            )
        ).casefold()

        if all(
            term in text
            for term in terms
        ):

            matches.append(item)

    matches.sort(
        key=lambda item: (
            item.name.casefold() != normalized,
            not item.name.casefold().startswith(
                normalized
            ),
            item.name.casefold(),
            item.environment,
            item.component_id,
        )
    )

    return tuple(
        matches[:limit]
    )


# ============================================================
# SECTION 20 - Individual Agent Components
# ============================================================

def get_agent_components(
    inventory: CopilotStudioComponentInventory,
    *,
    environment: str,
    agent_id: str,
    topics_only: bool = False,
) -> tuple[CopilotStudioComponent, ...]:

    normalized_environment = _resolve_environments(
        environment
    )[0]

    normalized_agent = _normalize_id(
        agent_id,
        required=True,
    )

    if type(topics_only) is not bool:

        raise ValueError(
            "Invalid topic filter."
        )

    source = (
        inventory.topics
        if topics_only
        else inventory.components
    )

    return tuple(
        item
        for item in source
        if (
            item.environment == normalized_environment
            and item.agent_id == normalized_agent
        )
    )


# ============================================================
# SECTION 21 - Individual Component Lookup
# ============================================================

def get_copilot_studio_component(
    inventory: CopilotStudioComponentInventory,
    *,
    environment: str,
    component_id: str,
) -> CopilotStudioComponent | None:

    normalized_environment = _resolve_environments(
        environment
    )[0]

    normalized_id = _normalize_id(
        component_id,
        required=True,
    )

    return next(
        (
            item
            for item in inventory.components
            if (
                item.environment == normalized_environment
                and item.component_id == normalized_id
            )
        ),
        None,
    )