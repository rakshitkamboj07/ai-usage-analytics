"""
AI Usage Pulse
Copilot Studio Conversation Analytics Service

Data source:
    Microsoft Dataverse conversationtranscripts

Supported environments:
    K-HUB-ENV
    PREPROD-COPILOT

Features:
    Conversation grouping
    Session reconciliation
    Agent identity mapping
    Sender identity references
    Test conversation separation
    Engagement analytics
    Resolution analytics
    Daily activity trends
    Environment analytics
    Agent analytics
    Channel analytics
    Data quality reporting

Privacy:
    Raw conversation text is not included in service results.
    Entra sender identifiers are internal references.
    Employee eligibility requires separate Graph verification.

All Dataverse operations are read-only.
"""

from __future__ import annotations

import json
import math

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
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

DEFAULT_REPORTING_DAYS = 28

MAX_REPORTING_DAYS = 366

TRANSCRIPT_PAGE_SIZE = 25

MAX_TRANSCRIPT_RECORDS = 50000

MAX_ACTIVITIES_PER_RECORD = 50000

CONVERSATION_MODES = frozenset(
    {
        "business",
        "test",
        "all",
    }
)

TRANSCRIPT_FIELDS = (
    "conversationtranscriptid",
    "name",
    "createdon",
    "conversationstarttime",
    "content",
    "metadata",
    "_bot_conversationtranscriptid_value",
)

KNOWN_CHANNELS = {
    "msteams": "Microsoft Teams",
    "teams": "Microsoft Teams",
    "directline": "Direct Line",
    "webchat": "Web Chat",
    "sharepoint": "SharePoint",
    "m365copilot": "Microsoft 365 Copilot",
    "copilotstudio": "Copilot Studio",
    "emulator": "Emulator",
    "omnichannel": "Omnichannel",
    "test": "Test",
}

KNOWN_OUTCOMES = {
    "resolved": "Resolved",
    "abandoned": "Abandoned",
    "abandon": "Abandoned",
    "escalated": "Escalated",
    "unresolved": "Unresolved",
    "none": "No Outcome",
}

KNOWN_ENGAGEMENT_TYPES = {
    "engaged": "Engaged",
    "unengaged": "Unengaged",
}


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioConversationError(RuntimeError):
    """Base conversation analytics exception."""


class CopilotStudioConversationValidationError(
    CopilotStudioConversationError
):
    """Invalid conversation analytics input."""


class CopilotStudioConversationLimitError(
    CopilotStudioConversationError
):
    """Conversation processing safety limit exceeded."""


# ============================================================
# SECTION 03 - Session Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioSession:

    started_at: datetime | None

    ended_at: datetime | None

    duration_seconds: float | None

    turn_count: int | None

    engagement: str

    outcome: str

    identity_method: str

    @property
    def is_engaged(self) -> bool:

        return self.engagement == "Engaged"

    @property
    def is_unengaged(self) -> bool:

        return self.engagement == "Unengaged"

    @property
    def is_resolved(self) -> bool:

        return self.outcome == "Resolved"

    @property
    def is_abandoned(self) -> bool:

        return self.outcome == "Abandoned"

    @property
    def is_escalated(self) -> bool:

        return self.outcome == "Escalated"


# ============================================================
# SECTION 04 - Conversation Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversation:

    environment: str

    transcript_ids: tuple[str, ...] = field(
        repr=False
    )

    agent_id: str | None

    agent_name: str | None

    sender_object_id: str | None = field(
        repr=False
    )

    sender_identity_count: int

    mode: str

    started_at: datetime

    last_activity_at: datetime | None

    transcript_count: int

    activity_count: int

    user_messages: int

    agent_messages: int

    unknown_sender_messages: int

    topic_recognitions: int

    topic_redirects: int

    error_events: int

    csat_requests: int

    csat_responses: int

    user_text_characters: int

    agent_text_characters: int

    channels: tuple[str, ...]

    sessions: tuple[CopilotStudioSession, ...]

    @property
    def is_business(self) -> bool:

        return self.mode == "business"

    @property
    def is_test(self) -> bool:

        return self.mode == "test"

    @property
    def total_messages(self) -> int:

        return (
            self.user_messages
            + self.agent_messages
            + self.unknown_sender_messages
        )

    @property
    def total_sessions(self) -> int:

        return len(self.sessions)

    @property
    def has_agent_mapping(self) -> bool:

        return (
            self.agent_id is not None
            and self.agent_name is not None
        )


# ============================================================
# SECTION 05 - Conversation KPIs
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversationKpis:

    total_conversations: int

    total_sessions: int

    unique_sender_ids: int

    active_agents: int

    user_messages: int

    agent_messages: int

    unknown_sender_messages: int

    total_messages: int

    total_activities: int

    engaged_sessions: int

    unengaged_sessions: int

    unknown_engagement_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    unresolved_sessions: int

    no_outcome_sessions: int

    other_outcome_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    engaged_resolution_rate: float | None

    abandonment_rate: float | None

    escalation_rate: float | None

    average_session_duration_seconds: float | None

    average_turns_per_session: float | None

    average_messages_per_conversation: float | None

    average_sessions_per_conversation: float | None

    sessions_with_duration: int

    sessions_with_turn_count: int

    topic_recognitions: int

    topic_redirects: int

    error_events: int

    csat_requests: int

    csat_responses: int

    conversations_with_errors: int

    conversations_without_sessions: int

    mapped_conversations: int

    unmapped_conversations: int

    conversations_with_single_sender: int

    conversations_with_multiple_senders: int

    conversations_without_sender: int


# ============================================================
# SECTION 06 - Daily Trend
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversationDailyTrend:

    activity_date: date

    conversations: int

    sessions: int

    unique_sender_ids: int

    active_agents: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    average_duration_seconds: float | None


# ============================================================
# SECTION 07 - Agent Conversation Summary
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentConversationSummary:

    environment: str

    agent_id: str

    agent_name: str

    conversations: int

    sessions: int

    unique_sender_ids: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    error_events: int

    topic_recognitions: int

    engagement_rate: float | None

    resolution_rate: float | None

    average_duration_seconds: float | None

    last_activity_at: datetime | None


# ============================================================
# SECTION 08 - Environment Summary
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEnvironmentConversationSummary:

    environment: str

    conversations: int

    sessions: int

    active_agents: int

    unique_sender_ids: int

    user_messages: int

    agent_messages: int

    engaged_sessions: int

    resolved_sessions: int

    abandoned_sessions: int

    escalated_sessions: int

    engagement_rate: float | None

    resolution_rate: float | None

    average_duration_seconds: float | None

    conversation_percentage: float | None


# ============================================================
# SECTION 09 - Distribution Models
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversationDistribution:

    label: str

    count: int

    percentage: float | None


@dataclass(frozen=True, slots=True)
class CopilotStudioConversationModeSummary:

    business_conversations: int

    test_conversations: int

    unknown_conversations: int

    conflicting_conversations: int

    all_conversations: int

    test_percentage: float | None


# ============================================================
# SECTION 10 - Data Quality Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversationDataQuality:

    source_records: int

    unique_transcript_records: int

    duplicate_transcript_records: int

    invalid_transcript_ids: int

    invalid_content_records: int

    missing_conversation_dates: int

    fallback_grouping_records: int

    split_conversation_groups: int

    duplicate_activities: int

    conflicting_activity_ids: int

    activities_without_ids: int

    invalid_activities: int

    raw_session_events: int

    duplicate_session_events: int

    conflicting_session_keys: int

    sessions_without_reliable_key: int

    explicit_session_ids: int

    time_window_sessions: int

    activity_fallback_sessions: int

    invalid_session_durations: int

    unmatched_agent_references: int

    conflicting_agent_references: int

    conflicting_sender_identities: int

    conversations_outside_period: int


# ============================================================
# SECTION 11 - Complete Analytics Response
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversationAnalytics:

    generated_at: datetime

    period_start: datetime

    period_end: datetime

    mode: str

    environments: tuple[str, ...]

    kpis: CopilotStudioConversationKpis

    mode_summary: CopilotStudioConversationModeSummary

    daily_trend: tuple[
        CopilotStudioConversationDailyTrend,
        ...,
    ]

    agent_summary: tuple[
        CopilotStudioAgentConversationSummary,
        ...,
    ]

    environment_summary: tuple[
        CopilotStudioEnvironmentConversationSummary,
        ...,
    ]

    channel_distribution: tuple[
        CopilotStudioConversationDistribution,
        ...,
    ]

    outcome_distribution: tuple[
        CopilotStudioConversationDistribution,
        ...,
    ]

    engagement_distribution: tuple[
        CopilotStudioConversationDistribution,
        ...,
    ]

    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ] = field(repr=False)

    data_quality: CopilotStudioConversationDataQuality


# ============================================================
# SECTION 12 - General Utilities
# ============================================================

def _normalize(
    value: Any,
) -> str:

    if not isinstance(value, str):
        return ""

    return "".join(
        character
        for character in value.casefold()
        if character.isalnum()
    )


def _mapping(
    value: Any,
) -> dict[str, Any]:

    if not isinstance(value, dict):
        return {}

    return {
        _normalize(key): item
        for key, item in value.items()
        if isinstance(key, str)
    }


def _decode_json(
    value: Any,
) -> dict[str, Any] | list[Any] | None:

    if isinstance(value, (dict, list)):
        return value

    if not isinstance(value, str):
        return None

    if not value.strip():
        return None

    try:

        result = json.loads(value)

    except (
        ValueError,
        TypeError,
        RecursionError,
    ):

        return None

    if isinstance(result, (dict, list)):
        return result

    return None


def _identifier(
    value: Any,
) -> str | None:

    if not isinstance(value, str):
        return None

    try:

        parsed = UUID(value.strip())

    except ValueError:
        return None

    if parsed.int == 0:
        return None

    return str(parsed)


def _scalar(
    value: Any,
) -> str | None:

    if isinstance(value, str):

        return value.strip() or None

    if type(value) is int:

        return str(value)

    return None


def _nonnegative_integer(
    value: Any,
) -> int | None:

    if type(value) is int:

        if 0 <= value <= 10**12:
            return value

    if type(value) is float:

        if (
            math.isfinite(value)
            and value.is_integer()
            and 0 <= value <= 10**12
        ):
            return int(value)

    if isinstance(value, str):

        text = value.strip()

        if (
            text.isascii()
            and text.isdigit()
            and len(text) <= 12
        ):
            return int(text)

    return None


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
    values: Iterable[float | int],
) -> float | None:

    total = 0.0

    count = 0

    for value in values:

        total += value

        count += 1

    if count == 0:
        return None

    return round(total / count, 2)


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


# ============================================================
# SECTION 13 - Timestamp Utilities
# ============================================================

def _timestamp(
    value: Any,
) -> datetime | None:

    if isinstance(value, bool):
        return None

    try:

        if isinstance(value, (float, int)):

            numeric = float(value)

            if not math.isfinite(numeric):
                return None

            if abs(numeric) > 10**11:

                numeric /= 1000

            return datetime.fromtimestamp(
                numeric,
                tz=timezone.utc,
            )

        if isinstance(value, str):

            text = value.strip()

            if not text:
                return None

            if (
                text.isascii()
                and text.isdigit()
                and 10 <= len(text) <= 13
            ):

                return _timestamp(int(text))

            if text.endswith("Z"):

                text = text[:-1] + "+00:00"

            parsed = datetime.fromisoformat(text)

            if (
                parsed.tzinfo is None
                or parsed.utcoffset() is None
            ):

                return None

            return parsed.astimezone(
                timezone.utc
            )

    except (
        ValueError,
        OverflowError,
        OSError,
    ):

        return None

    return None


def _utc_datetime(
    value: datetime,
) -> datetime:

    if (
        not isinstance(value, datetime)
        or value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise ValueError(
            "A timezone-aware datetime is required."
        )

    return value.astimezone(timezone.utc)


def _validate_period(
    start_date: datetime,
    end_date: datetime,
) -> tuple[datetime, datetime]:

    start = _utc_datetime(start_date)

    end = _utc_datetime(end_date)

    if start >= end:

        raise ValueError(
            "Start date must precede end date."
        )

    if end - start > timedelta(
        days=MAX_REPORTING_DAYS
    ):

        raise ValueError(
            "Reporting period exceeds the supported limit."
        )

    return start, end


def _default_period(
    days: int,
) -> tuple[datetime, datetime]:

    if (
        type(days) is not int
        or not 1 <= days <= MAX_REPORTING_DAYS
    ):

        raise ValueError(
            "Invalid reporting period."
        )

    now = datetime.now(timezone.utc)

    start = (
        now.replace(
            hour=0,
            minute=0,
            second=0,
            microsecond=0,
        )
        - timedelta(days=days - 1)
    )

    return start, now


def _format_datetime(
    value: datetime,
) -> str:

    return (
        _utc_datetime(value)
        .isoformat()
        .replace("+00:00", "Z")
    )


# ============================================================
# SECTION 14 - Environment and Mode Validation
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


def _validate_mode(
    mode: str,
) -> str:

    if not isinstance(mode, str):

        raise ValueError(
            "Invalid conversation mode."
        )

    normalized = mode.strip().casefold()

    if normalized not in CONVERSATION_MODES:

        raise ValueError(
            "Conversation mode must be "
            "business, test or all."
        )

    return normalized


# ============================================================
# SECTION 15 - Activity Classification
# ============================================================

def _sender_role(
    sender: dict[str, Any],
) -> str:

    role = sender.get("role")

    if isinstance(role, bool):
        return "Unknown"

    if role == 1 or _normalize(role) in {
        "1",
        "user",
        "human",
    }:

        return "User"

    if role == 0 or _normalize(role) in {
        "0",
        "bot",
        "agent",
        "assistant",
    }:

        return "Agent"

    return "Unknown"


def _classify_mode(
    flags: set[bool],
) -> str:

    if flags == {True}:
        return "test"

    if flags == {False}:
        return "business"

    if len(flags) > 1:
        return "conflicting"

    return "unknown"


def _classify_channel(
    value: Any,
) -> str:

    normalized = _normalize(value)

    if not normalized:
        return "Unknown"

    return KNOWN_CHANNELS.get(
        normalized,
        "Other",
    )


def _extract_activities(
    record: dict[str, Any],
) -> list[Any] | None:

    content = _decode_json(
        record.get("content")
    )

    if isinstance(content, list):

        return content

    content_map = _mapping(content)

    activities = content_map.get("activities")

    if isinstance(activities, list):

        return activities

    activity = content_map.get("activity")

    if isinstance(activity, dict):

        return [activity]

    return None


# ============================================================
# SECTION 16 - Session Construction
# ============================================================

def _build_session(
    activity: dict[str, Any],
    value: dict[str, Any],
    quality: Counter[str],
) -> tuple[
    tuple[str, ...],
    CopilotStudioSession,
] | None:

    quality["raw_session_events"] += 1

    session_id = _scalar(
        value.get("sessionid")
    )

    activity_id = _scalar(
        activity.get("id")
    )

    start = _timestamp(
        value.get("starttimeutc")
    )

    if start is None:

        start = _timestamp(
            value.get("starttime")
        )

    end = _timestamp(
        value.get("endtimeutc")
    )

    if end is None:

        end = _timestamp(
            value.get("endtime")
        )

    duration = None

    if (
        start is not None
        and end is not None
    ):

        if end >= start:

            duration = round(
                (end - start).total_seconds(),
                3,
            )

        else:

            quality[
                "invalid_session_durations"
            ] += 1

    if session_id:

        key = (
            "session",
            session_id,
        )

        identity_method = "session_id"

    elif (
        start is not None
        and end is not None
        and end >= start
    ):

        key = (
            "window",
            start.isoformat(),
            end.isoformat(),
        )

        identity_method = "time_window"

    elif activity_id:

        key = (
            "activity",
            activity_id,
        )

        identity_method = "activity_id"

    else:

        quality[
            "sessions_without_reliable_key"
        ] += 1

        return None

    engagement_raw = _normalize(
        value.get("type")
        or value.get("sessiontype")
    )

    outcome_raw = _normalize(
        value.get("outcome")
        or value.get("sessionoutcome")
    )

    engagement = KNOWN_ENGAGEMENT_TYPES.get(
        engagement_raw,
        "Unknown",
    )

    if not outcome_raw:

        outcome = "No Outcome"

    else:

        outcome = KNOWN_OUTCOMES.get(
            outcome_raw,
            "Other",
        )

    session = CopilotStudioSession(
        started_at=start,
        ended_at=end,
        duration_seconds=duration,
        turn_count=_nonnegative_integer(
            value.get("turncount")
        ),
        engagement=engagement,
        outcome=outcome,
        identity_method=identity_method,
    )

    return key, session


# ============================================================
# SECTION 17 - Single Conversation Processing
# ============================================================

def _build_conversation(
    environment: str,
    started_at: datetime,
    records: list[dict[str, Any]],
    agent_lookup: dict[tuple[str, str], str],
    quality: Counter[str],
) -> CopilotStudioConversation:

    transcript_ids: list[str] = []

    agent_references: set[str] = set()

    sender_references: set[str] = set()

    design_flags: set[bool] = set()

    channels: set[str] = set()

    seen_activities: dict[str, dict[str, Any]] = {}

    session_candidates: dict[
        tuple[str, ...],
        list[CopilotStudioSession],
    ] = defaultdict(list)

    activity_count = 0

    user_messages = 0

    agent_messages = 0

    unknown_messages = 0

    user_characters = 0

    agent_characters = 0

    topic_recognitions = 0

    topic_redirects = 0

    error_events = 0

    csat_requests = 0

    csat_responses = 0

    last_activity_at: datetime | None = None

    if len(records) > 1:

        quality[
            "split_conversation_groups"
        ] += 1

    for record in records:

        transcript_id = _identifier(
            record.get("conversationtranscriptid")
        )

        if transcript_id is not None:

            transcript_ids.append(
                transcript_id
            )

        lookup_id = _identifier(
            record.get(
                "_bot_conversationtranscriptid_value"
            )
        )

        if lookup_id:

            agent_references.add(
                lookup_id
            )

            if (
                environment,
                lookup_id,
            ) not in agent_lookup:

                quality[
                    "unmatched_agent_references"
                ] += 1

        else:

            quality[
                "unmatched_agent_references"
            ] += 1

        activities = _extract_activities(
            record
        )

        if activities is None:

            quality[
                "invalid_content_records"
            ] += 1

            continue

        if len(activities) > MAX_ACTIVITIES_PER_RECORD:

            raise CopilotStudioConversationLimitError(
                "Transcript activity safety limit exceeded."
            )

        for raw_activity in activities:

            if not isinstance(raw_activity, dict):

                quality[
                    "invalid_activities"
                ] += 1

                continue

            activity = _mapping(
                raw_activity
            )

            activity_id = _scalar(
                activity.get("id")
            )

            if activity_id:

                previous = seen_activities.get(
                    activity_id
                )

                if previous is not None:

                    if previous == raw_activity:

                        quality[
                            "duplicate_activities"
                        ] += 1

                        continue

                    quality[
                        "conflicting_activity_ids"
                    ] += 1

                else:

                    seen_activities[
                        activity_id
                    ] = raw_activity

            else:

                quality[
                    "activities_without_ids"
                ] += 1

            activity_count += 1

            activity_type = _normalize(
                activity.get("type")
            )

            value_type = _normalize(
                activity.get("valuetype")
            )

            sender = _mapping(
                activity.get("from")
            )

            role = _sender_role(sender)

            value = _mapping(
                _decode_json(
                    activity.get("value")
                )
            )

            activity_time = _timestamp(
                activity.get("timestamp")
            )

            if activity_time is not None:

                if (
                    last_activity_at is None
                    or activity_time > last_activity_at
                ):

                    last_activity_at = activity_time

            # ------------------------------------------------
            # Business and test classification
            # ------------------------------------------------

            if value_type == "conversationinfo":

                design_mode = value.get(
                    "isdesignmode"
                )

                if type(design_mode) is bool:

                    design_flags.add(
                        design_mode
                    )

            # ------------------------------------------------
            # Sender identity references
            # ------------------------------------------------

            if role == "User":

                for key in (
                    "aadobjectid",
                    "azureadobjectid",
                    "entraobjectid",
                ):

                    candidate = _identifier(
                        sender.get(key)
                    )

                    if candidate:

                        sender_references.add(
                            candidate
                        )

            # ------------------------------------------------
            # User messages and agent responses
            # ------------------------------------------------

            if activity_type == "message":

                channel = _classify_channel(
                    activity.get("channelid")
                )

                channels.add(channel)

                text = activity.get("text")

                character_count = (
                    len(text)
                    if isinstance(text, str)
                    and text.strip()
                    else 0
                )

                if role == "User":

                    user_messages += 1

                    user_characters += (
                        character_count
                    )

                elif role == "Agent":

                    agent_messages += 1

                    agent_characters += (
                        character_count
                    )

                else:

                    unknown_messages += 1

            # ------------------------------------------------
            # Topic analytics
            # ------------------------------------------------

            if value_type == "intentrecognition":

                topic_recognitions += 1

            elif value_type == "dialogredirect":

                topic_redirects += 1

            # ------------------------------------------------
            # Error analytics
            # ------------------------------------------------

            if value_type in {
                "dialogerrordetail",
                "error",
            }:

                error_events += 1

            # ------------------------------------------------
            # Satisfaction analytics
            # ------------------------------------------------

            if value_type == "csatsurveyrequest":

                csat_requests += 1

            elif value_type == "csatsurveyresponse":

                csat_responses += 1

            # ------------------------------------------------
            # Session analytics
            # ------------------------------------------------

            if value_type == "sessioninfo":

                result = _build_session(
                    activity,
                    value,
                    quality,
                )

                if result is not None:

                    session_key, session = result

                    session_candidates[
                        session_key
                    ].append(session)

    # --------------------------------------------------------
    # Session deduplication
    # --------------------------------------------------------

    sessions: list[CopilotStudioSession] = []

    for candidates in session_candidates.values():

        unique_sessions = set(candidates)

        if len(unique_sessions) > 1:

            quality[
                "conflicting_session_keys"
            ] += 1

            continue

        if len(candidates) > 1:

            quality[
                "duplicate_session_events"
            ] += len(candidates) - 1

        session = candidates[0]

        sessions.append(session)

        if session.identity_method == "session_id":

            quality[
                "explicit_session_ids"
            ] += 1

        elif session.identity_method == "time_window":

            quality[
                "time_window_sessions"
            ] += 1

        else:

            quality[
                "activity_fallback_sessions"
            ] += 1

        if session.ended_at is not None:

            if (
                last_activity_at is None
                or session.ended_at > last_activity_at
            ):

                last_activity_at = session.ended_at

    # --------------------------------------------------------
    # Environment-specific agent mapping
    # --------------------------------------------------------

    agent_id = None

    agent_name = None

    if len(agent_references) == 1:

        candidate = next(
            iter(agent_references)
        )

        agent_id = candidate

        agent_name = agent_lookup.get(
            (
                environment,
                candidate,
            )
        )

    elif len(agent_references) > 1:

        quality[
            "conflicting_agent_references"
        ] += 1

    # --------------------------------------------------------
    # Single-user attribution
    # --------------------------------------------------------

    sender_object_id = None

    if len(sender_references) == 1:

        sender_object_id = next(
            iter(sender_references)
        )

    elif len(sender_references) > 1:

        quality[
            "conflicting_sender_identities"
        ] += 1

    return CopilotStudioConversation(
        environment=environment,
        transcript_ids=tuple(
            sorted(transcript_ids)
        ),
        agent_id=agent_id,
        agent_name=agent_name,
        sender_object_id=sender_object_id,
        sender_identity_count=len(
            sender_references
        ),
        mode=_classify_mode(
            design_flags
        ),
        started_at=started_at,
        last_activity_at=last_activity_at,
        transcript_count=len(records),
        activity_count=activity_count,
        user_messages=user_messages,
        agent_messages=agent_messages,
        unknown_sender_messages=unknown_messages,
        topic_recognitions=topic_recognitions,
        topic_redirects=topic_redirects,
        error_events=error_events,
        csat_requests=csat_requests,
        csat_responses=csat_responses,
        user_text_characters=user_characters,
        agent_text_characters=agent_characters,
        channels=tuple(sorted(channels)),
        sessions=tuple(
            sorted(
                sessions,
                key=lambda item: (
                    item.started_at is None,
                    item.started_at or started_at,
                ),
            )
        ),
    )


# ============================================================
# SECTION 18 - KPI Calculations
# ============================================================

def _build_kpis(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
) -> CopilotStudioConversationKpis:

    sessions = [
        session
        for conversation in conversations
        for session in conversation.sessions
    ]

    total_conversations = len(conversations)

    total_sessions = len(sessions)

    unique_senders = {
        item.sender_object_id
        for item in conversations
        if item.sender_object_id is not None
    }

    active_agents = {
        (
            item.environment,
            item.agent_id,
        )
        for item in conversations
        if item.has_agent_mapping
    }

    engaged = sum(
        item.is_engaged
        for item in sessions
    )

    unengaged = sum(
        item.is_unengaged
        for item in sessions
    )

    resolved = sum(
        item.is_resolved
        for item in sessions
    )

    engaged_resolved = sum(
        item.is_engaged and item.is_resolved
        for item in sessions
    )

    abandoned = sum(
        item.is_abandoned
        for item in sessions
    )

    escalated = sum(
        item.is_escalated
        for item in sessions
    )

    user_messages = sum(
        item.user_messages
        for item in conversations
    )

    agent_messages = sum(
        item.agent_messages
        for item in conversations
    )

    unknown_messages = sum(
        item.unknown_sender_messages
        for item in conversations
    )

    total_messages = (
        user_messages
        + agent_messages
        + unknown_messages
    )

    durations = [
        item.duration_seconds
        for item in sessions
        if item.duration_seconds is not None
    ]

    turns = [
        item.turn_count
        for item in sessions
        if item.turn_count is not None
    ]

    outcomes = Counter(
        item.outcome
        for item in sessions
    )

    mapped = sum(
        item.has_agent_mapping
        for item in conversations
    )

    return CopilotStudioConversationKpis(
        total_conversations=total_conversations,
        total_sessions=total_sessions,
        unique_sender_ids=len(unique_senders),
        active_agents=len(active_agents),
        user_messages=user_messages,
        agent_messages=agent_messages,
        unknown_sender_messages=unknown_messages,
        total_messages=total_messages,
        total_activities=sum(
            item.activity_count
            for item in conversations
        ),
        engaged_sessions=engaged,
        unengaged_sessions=unengaged,
        unknown_engagement_sessions=(
            total_sessions - engaged - unengaged
        ),
        resolved_sessions=resolved,
        abandoned_sessions=abandoned,
        escalated_sessions=escalated,
        unresolved_sessions=outcomes["Unresolved"],
        no_outcome_sessions=outcomes["No Outcome"],
        other_outcome_sessions=outcomes["Other"],
        engagement_rate=_percentage(
            engaged,
            total_sessions,
        ),
        resolution_rate=_percentage(
            resolved,
            total_sessions,
        ),
        engaged_resolution_rate=_percentage(
            engaged_resolved,
            engaged,
        ),
        abandonment_rate=_percentage(
            abandoned,
            total_sessions,
        ),
        escalation_rate=_percentage(
            escalated,
            total_sessions,
        ),
        average_session_duration_seconds=_average(
            durations
        ),
        average_turns_per_session=_average(
            turns
        ),
        average_messages_per_conversation=_ratio(
            total_messages,
            total_conversations,
        ),
        average_sessions_per_conversation=_ratio(
            total_sessions,
            total_conversations,
        ),
        sessions_with_duration=len(durations),
        sessions_with_turn_count=len(turns),
        topic_recognitions=sum(
            item.topic_recognitions
            for item in conversations
        ),
        topic_redirects=sum(
            item.topic_redirects
            for item in conversations
        ),
        error_events=sum(
            item.error_events
            for item in conversations
        ),
        csat_requests=sum(
            item.csat_requests
            for item in conversations
        ),
        csat_responses=sum(
            item.csat_responses
            for item in conversations
        ),
        conversations_with_errors=sum(
            item.error_events > 0
            for item in conversations
        ),
        conversations_without_sessions=sum(
            not item.sessions
            for item in conversations
        ),
        mapped_conversations=mapped,
        unmapped_conversations=(
            total_conversations - mapped
        ),
        conversations_with_single_sender=sum(
            item.sender_identity_count == 1
            for item in conversations
        ),
        conversations_with_multiple_senders=sum(
            item.sender_identity_count > 1
            for item in conversations
        ),
        conversations_without_sender=sum(
            item.sender_identity_count == 0
            for item in conversations
        ),
    )


# ============================================================
# SECTION 19 - Conversation Mode Distribution
# ============================================================

def _build_mode_summary(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
) -> CopilotStudioConversationModeSummary:

    counts = Counter(
        item.mode
        for item in conversations
    )

    total = len(conversations)

    return CopilotStudioConversationModeSummary(
        business_conversations=counts["business"],
        test_conversations=counts["test"],
        unknown_conversations=counts["unknown"],
        conflicting_conversations=counts["conflicting"],
        all_conversations=total,
        test_percentage=_percentage(
            counts["test"],
            total,
        ),
    )


# ============================================================
# SECTION 20 - Daily Activity Trend
# ============================================================

def _build_daily_trend(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    start_date: datetime,
    end_date: datetime,
) -> tuple[CopilotStudioConversationDailyTrend, ...]:

    grouped: dict[
        date,
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    for item in conversations:

        grouped[
            item.started_at.date()
        ].append(item)

    result: list[
        CopilotStudioConversationDailyTrend
    ] = []

    current = start_date.date()

    final = (
        end_date - timedelta(microseconds=1)
    ).date()

    while current <= final:

        members = tuple(
            grouped.get(current, [])
        )

        kpis = _build_kpis(members)

        result.append(
            CopilotStudioConversationDailyTrend(
                activity_date=current,
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                unique_sender_ids=kpis.unique_sender_ids,
                active_agents=kpis.active_agents,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                abandoned_sessions=kpis.abandoned_sessions,
                escalated_sessions=kpis.escalated_sessions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
                average_duration_seconds=(
                    kpis.average_session_duration_seconds
                ),
            )
        )

        current += timedelta(days=1)

    return tuple(result)


# ============================================================
# SECTION 21 - Agent-Wise Conversation Analytics
# ============================================================

def _build_agent_summary(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    inventory: CopilotStudioAgentInventory,
) -> tuple[CopilotStudioAgentConversationSummary, ...]:

    grouped: dict[
        tuple[str, str],
        list[CopilotStudioConversation],
    ] = defaultdict(list)

    for item in conversations:

        if (
            item.agent_id is not None
            and item.has_agent_mapping
        ):

            grouped[
                (
                    item.environment,
                    item.agent_id,
                )
            ].append(item)

    result: list[
        CopilotStudioAgentConversationSummary
    ] = []

    for agent in inventory.agents:

        members = tuple(
            grouped.get(
                agent.identity,
                [],
            )
        )

        kpis = _build_kpis(members)

        latest_activity = max(
            (
                item.last_activity_at
                or item.started_at
                for item in members
            ),
            default=None,
        )

        result.append(
            CopilotStudioAgentConversationSummary(
                environment=agent.environment,
                agent_id=agent.agent_id,
                agent_name=agent.name,
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                unique_sender_ids=kpis.unique_sender_ids,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                abandoned_sessions=kpis.abandoned_sessions,
                escalated_sessions=kpis.escalated_sessions,
                error_events=kpis.error_events,
                topic_recognitions=kpis.topic_recognitions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
                average_duration_seconds=(
                    kpis.average_session_duration_seconds
                ),
                last_activity_at=latest_activity,
            )
        )

    return tuple(
        sorted(
            result,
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
# SECTION 22 - Environment-Wise Analytics
# ============================================================

def _build_environment_summary(
    conversations: tuple[
        CopilotStudioConversation,
        ...,
    ],
    environments: tuple[str, ...],
) -> tuple[
    CopilotStudioEnvironmentConversationSummary,
    ...,
]:

    result: list[
        CopilotStudioEnvironmentConversationSummary
    ] = []

    for environment in environments:

        members = tuple(
            item
            for item in conversations
            if item.environment == environment
        )

        kpis = _build_kpis(members)

        result.append(
            CopilotStudioEnvironmentConversationSummary(
                environment=environment,
                conversations=kpis.total_conversations,
                sessions=kpis.total_sessions,
                active_agents=kpis.active_agents,
                unique_sender_ids=kpis.unique_sender_ids,
                user_messages=kpis.user_messages,
                agent_messages=kpis.agent_messages,
                engaged_sessions=kpis.engaged_sessions,
                resolved_sessions=kpis.resolved_sessions,
                abandoned_sessions=kpis.abandoned_sessions,
                escalated_sessions=kpis.escalated_sessions,
                engagement_rate=kpis.engagement_rate,
                resolution_rate=kpis.resolution_rate,
                average_duration_seconds=(
                    kpis.average_session_duration_seconds
                ),
                conversation_percentage=_percentage(
                    len(members),
                    len(conversations),
                ),
            )
        )

    return tuple(result)


# ============================================================
# SECTION 23 - General Distribution Builder
# ============================================================

def _build_distribution(
    labels: Iterable[str],
) -> tuple[CopilotStudioConversationDistribution, ...]:

    counts = Counter(labels)

    total = sum(counts.values())

    return tuple(
        CopilotStudioConversationDistribution(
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
# SECTION 24 - Build Conversation Analytics
# ============================================================

def build_copilot_studio_conversation_analytics(
    records: Iterable[
        tuple[str, dict[str, Any]]
    ],
    *,
    agent_inventory: CopilotStudioAgentInventory,
    start_date: datetime,
    end_date: datetime,
    mode: str = "business",
) -> CopilotStudioConversationAnalytics:

    start, end = _validate_period(
        start_date,
        end_date,
    )

    selected_mode = _validate_mode(mode)

    environments = agent_inventory.environments

    if (
        not environments
        or len(set(environments)) != len(environments)
        or any(
            item not in get_supported_environments()
            for item in environments
        )
    ):

        raise ValueError(
            "Invalid agent inventory environments."
        )

    agent_lookup = {
        agent.identity: agent.name
        for agent in agent_inventory.agents
    }

    if len(agent_lookup) != len(
        agent_inventory.agents
    ):

        raise CopilotStudioConversationValidationError(
            "Duplicate agent inventory references."
        )

    quality: Counter[str] = Counter()

    seen_records: dict[
        tuple[str, str],
        dict[str, Any],
    ] = {}

    grouped: dict[
        tuple[str, str, datetime],
        list[dict[str, Any]],
    ] = defaultdict(list)

    for environment, record in records:

        quality["source_records"] += 1

        if quality["source_records"] > MAX_TRANSCRIPT_RECORDS:

            raise CopilotStudioConversationLimitError(
                "Maximum transcript record limit exceeded."
            )

        if environment not in environments:

            raise CopilotStudioConversationValidationError(
                "Unexpected transcript environment."
            )

        if not isinstance(record, dict):

            raise CopilotStudioConversationValidationError(
                "Invalid transcript record."
            )

        transcript_id = _identifier(
            record.get(
                "conversationtranscriptid"
            )
        )

        if transcript_id is None:

            quality["invalid_transcript_ids"] += 1

            continue

        identity = (
            environment,
            transcript_id,
        )

        existing = seen_records.get(identity)

        if existing is not None:

            if existing != record:

                raise CopilotStudioConversationValidationError(
                    "Conflicting transcript record contents."
                )

            quality[
                "duplicate_transcript_records"
            ] += 1

            continue

        seen_records[identity] = record

        started_at = _timestamp(
            record.get(
                "conversationstarttime"
            )
        )

        if started_at is None:

            quality[
                "missing_conversation_dates"
            ] += 1

            continue

        if not start <= started_at < end:

            quality[
                "conversations_outside_period"
            ] += 1

            continue

        name = _scalar(
            record.get("name")
        )

        if name is None:

            quality[
                "fallback_grouping_records"
            ] += 1

            group_name = f"record:{transcript_id}"

        else:

            group_name = f"conversation:{name}"

        key = (
            environment,
            group_name,
            started_at,
        )

        grouped[key].append(record)

    quality["unique_transcript_records"] = len(
        seen_records
    )

    # Release the duplicate-detection index before processing.

    seen_records.clear()

    conversations: list[
        CopilotStudioConversation
    ] = []

    while grouped:

        key, members = grouped.popitem()

        environment, _, started_at = key

        conversation = _build_conversation(
            environment,
            started_at,
            members,
            agent_lookup,
            quality,
        )

        conversations.append(
            conversation
        )

    all_conversations = tuple(
        sorted(
            conversations,
            key=lambda item: (
                item.started_at,
                item.environment,
                item.transcript_ids,
            ),
        )
    )

    mode_summary = _build_mode_summary(
        all_conversations
    )

    if selected_mode == "all":

        selected = all_conversations

    else:

        selected = tuple(
            item
            for item in all_conversations
            if item.mode == selected_mode
        )

    kpis = _build_kpis(selected)

    daily_trend = _build_daily_trend(
        selected,
        start,
        end,
    )

    agent_summary = _build_agent_summary(
        selected,
        agent_inventory,
    )

    environment_summary = (
        _build_environment_summary(
            selected,
            environments,
        )
    )

    channel_distribution = _build_distribution(
        (
            item.channels[0]
            if len(item.channels) == 1
            else "Multiple"
            if len(item.channels) > 1
            else "Unknown"
        )
        for item in selected
    )

    outcome_distribution = _build_distribution(
        session.outcome
        for item in selected
        for session in item.sessions
    )

    engagement_distribution = _build_distribution(
        session.engagement
        for item in selected
        for session in item.sessions
    )

    data_quality = CopilotStudioConversationDataQuality(
        source_records=quality["source_records"],
        unique_transcript_records=quality[
            "unique_transcript_records"
        ],
        duplicate_transcript_records=quality[
            "duplicate_transcript_records"
        ],
        invalid_transcript_ids=quality[
            "invalid_transcript_ids"
        ],
        invalid_content_records=quality[
            "invalid_content_records"
        ],
        missing_conversation_dates=quality[
            "missing_conversation_dates"
        ],
        fallback_grouping_records=quality[
            "fallback_grouping_records"
        ],
        split_conversation_groups=quality[
            "split_conversation_groups"
        ],
        duplicate_activities=quality[
            "duplicate_activities"
        ],
        conflicting_activity_ids=quality[
            "conflicting_activity_ids"
        ],
        activities_without_ids=quality[
            "activities_without_ids"
        ],
        invalid_activities=quality[
            "invalid_activities"
        ],
        raw_session_events=quality[
            "raw_session_events"
        ],
        duplicate_session_events=quality[
            "duplicate_session_events"
        ],
        conflicting_session_keys=quality[
            "conflicting_session_keys"
        ],
        sessions_without_reliable_key=quality[
            "sessions_without_reliable_key"
        ],
        explicit_session_ids=quality[
            "explicit_session_ids"
        ],
        time_window_sessions=quality[
            "time_window_sessions"
        ],
        activity_fallback_sessions=quality[
            "activity_fallback_sessions"
        ],
        invalid_session_durations=quality[
            "invalid_session_durations"
        ],
        unmatched_agent_references=quality[
            "unmatched_agent_references"
        ],
        conflicting_agent_references=quality[
            "conflicting_agent_references"
        ],
        conflicting_sender_identities=quality[
            "conflicting_sender_identities"
        ],
        conversations_outside_period=quality[
            "conversations_outside_period"
        ],
    )

    return CopilotStudioConversationAnalytics(
        generated_at=datetime.now(timezone.utc),
        period_start=start,
        period_end=end,
        mode=selected_mode,
        environments=environments,
        kpis=kpis,
        mode_summary=mode_summary,
        daily_trend=daily_trend,
        agent_summary=agent_summary,
        environment_summary=environment_summary,
        channel_distribution=channel_distribution,
        outcome_distribution=outcome_distribution,
        engagement_distribution=engagement_distribution,
        conversations=selected,
        data_quality=data_quality,
    )


# ============================================================
# SECTION 25 - Live Transcript Retrieval
# ============================================================

def _retrieve_conversation_records(
    environments: tuple[str, ...],
    start_date: datetime,
    end_date: datetime,
) -> Iterable[tuple[str, dict[str, Any]]]:

    start, end = _validate_period(
        start_date,
        end_date,
    )

    expression = (
        f"conversationstarttime ge "
        f"{_format_datetime(start)} "
        f"and conversationstarttime lt "
        f"{_format_datetime(end)}"
    )

    for environment in environments:

        with DataverseClient(
            environment,
            page_size=TRANSCRIPT_PAGE_SIZE,
            max_pages=2500,
        ) as client:

            for record in client._iterate_records(
                "conversationtranscripts",
                fields=TRANSCRIPT_FIELDS,
                filter_expression=expression,
            ):

                yield environment, record


# ============================================================
# SECTION 26 - Public Conversation Analytics Service
# ============================================================

def get_copilot_studio_conversation_analytics(
    *,
    environment: str | None = None,
    days: int = DEFAULT_REPORTING_DAYS,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    mode: str = "business",
    agent_inventory: CopilotStudioAgentInventory | None = None,
) -> CopilotStudioConversationAnalytics:

    selected_mode = _validate_mode(mode)

    if (
        start_date is None
        and end_date is None
    ):

        start, end = _default_period(days)

    elif (
        start_date is not None
        and end_date is not None
    ):

        start, end = _validate_period(
            start_date,
            end_date,
        )

    else:

        raise ValueError(
            "Both start_date and end_date are required."
        )

    environments = _resolve_environments(
        environment
    )

    if agent_inventory is None:

        agent_inventory = (
            get_copilot_studio_agent_inventory(
                environment=environment
            )
        )

    elif environment is None:

        environments = agent_inventory.environments

    if agent_inventory.environments != environments:

        raise ValueError(
            "Agent inventory environment mismatch."
        )

    records = _retrieve_conversation_records(
        environments,
        start,
        end,
    )

    return build_copilot_studio_conversation_analytics(
        records,
        agent_inventory=agent_inventory,
        start_date=start,
        end_date=end,
        mode=selected_mode,
    )