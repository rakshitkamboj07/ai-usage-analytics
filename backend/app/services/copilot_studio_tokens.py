"""
AI Usage Pulse
Copilot Studio Token Analytics Service

Data source:
    Microsoft Dataverse conversation transcripts

Capabilities:
    Reported token measurement extraction
    Token arithmetic reconciliation
    Overlapping measurement protection
    Visible-text token estimation
    Agent token analytics
    Employee sender token analytics
    Environment token analytics
    Daily token trends
    Data quality reporting

Important:
    Reported and estimated token measurements are distinct.

    Visible-text token estimates exclude unavailable internal
    prompts, orchestration, reasoning and tool execution.

    This service does not calculate Microsoft Copilot Credits
    or official Microsoft billing.

    Raw conversation messages are never returned.
"""

from __future__ import annotations

import math

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from typing import Any, Iterable, Iterator

import tiktoken

from app.services.copilot_studio_agents import (
    CopilotStudioAgentInventory,
    get_copilot_studio_agent_inventory,
)

from app.services.copilot_studio_conversations import (
    CopilotStudioConversation,
    CopilotStudioConversationAnalytics,
    build_copilot_studio_conversation_analytics,
    _default_period,
    _resolve_environments,
    _retrieve_conversation_records,
    _validate_mode,
    _validate_period,
    _extract_activities,
    _identifier,
    _mapping,
    _normalize,
    _scalar,
    _sender_role,
    _decode_json,
    MAX_TRANSCRIPT_RECORDS,
    MAX_ACTIVITIES_PER_RECORD,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

DEFAULT_REPORTING_DAYS = 28

TOKENIZER_ENCODING = "o200k_base"

MAX_JSON_DEPTH = 20

MAX_JSON_NODES = 50000

MAX_TOKEN_VALUE = 10**12

MAX_MESSAGE_CHARACTERS = 1_000_000

TOKEN_ALIASES = {
    "prompttokens": "prompt_tokens",
    "prompttokencount": "prompt_tokens",

    "completiontokens": "completion_tokens",
    "completiontokencount": "completion_tokens",

    "inputtokens": "input_tokens",
    "inputtokencount": "input_tokens",

    "outputtokens": "output_tokens",
    "outputtokencount": "output_tokens",

    "totaltokens": "total_tokens",
    "totaltokencount": "total_tokens",

    "cachedtokens": "cached_tokens",

    "reasoningtokens": "reasoning_tokens",
}

ALLOWED_NESTED_JSON_FIELDS = frozenset(
    {
        "value",
        "usage",
        "tokenusage",
        "metadata",
        "details",
    }
)

EXCLUDED_CONTENT_FIELDS = frozenset(
    {
        "text",
        "speak",
        "attachments",
        "suggestedactions",
    }
)

TOKEN_SOURCES = (
    "reported",
    "estimated",
    "unavailable",
)


# ============================================================
# SECTION 02 - Exceptions
# ============================================================

class CopilotStudioTokenError(RuntimeError):
    """Base token analytics exception."""


class CopilotStudioTokenValidationError(
    CopilotStudioTokenError
):
    """Invalid token analytics data."""


class CopilotStudioTokenLimitError(
    CopilotStudioTokenError
):
    """Token processing safety limit exceeded."""


class CopilotStudioTokenizerError(
    CopilotStudioTokenError
):
    """Tokenizer initialization or execution failed."""


# ============================================================
# SECTION 03 - Token Measurement Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioTokenMeasurement:

    input_tokens: int | None

    output_tokens: int | None

    total_tokens: int

    cached_tokens: int | None

    reasoning_tokens: int | None

    measurement_type: str


# ============================================================
# SECTION 04 - Conversation Token Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioConversationTokens:

    environment: str

    transcript_ids: tuple[str, ...] = field(
        repr=False
    )

    agent_id: str | None

    agent_name: str | None

    sender_object_id: str | None = field(
        repr=False
    )

    started_at: datetime

    mode: str

    source: str

    reported_input_tokens: int | None

    reported_output_tokens: int | None

    reported_total_tokens: int | None

    estimated_input_tokens: int | None

    estimated_output_tokens: int | None

    estimated_total_tokens: int | None

    selected_total_tokens: int | None

    cached_tokens: int | None

    reasoning_tokens: int | None

    token_measurement_objects: int

    token_measurement_activities: int

    ambiguous_measurements: bool

    incomplete_measurements: bool

    user_messages_tokenized: int

    agent_messages_tokenized: int

    @property
    def is_reported(self) -> bool:

        return self.source == "reported"

    @property
    def is_estimated(self) -> bool:

        return self.source == "estimated"

    @property
    def is_available(self) -> bool:

        return self.selected_total_tokens is not None


# ============================================================
# SECTION 05 - Token KPIs
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioTokenKpis:

    total_conversations: int

    reported_conversations: int

    estimated_conversations: int

    unavailable_conversations: int

    ambiguous_conversations: int

    total_selected_tokens: int | None

    reported_tokens: int | None

    estimated_tokens: int | None

    reported_input_tokens: int | None

    reported_output_tokens: int | None

    estimated_input_tokens: int | None

    estimated_output_tokens: int | None

    reported_cached_tokens: int | None

    reported_reasoning_tokens: int | None

    reported_coverage_percentage: float | None

    estimated_coverage_percentage: float | None

    overall_coverage_percentage: float | None

    reported_token_share_percentage: float | None

    estimated_token_share_percentage: float | None

    average_tokens_per_measured_conversation: float | None

    average_tokens_per_reported_conversation: float | None

    average_tokens_per_estimated_conversation: float | None

    maximum_conversation_tokens: int | None

    active_agents_with_token_data: int

    unique_senders_with_token_data: int


# ============================================================
# SECTION 06 - Daily Token Trend
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioTokenDailyTrend:

    activity_date: date

    conversations: int

    reported_conversations: int

    estimated_conversations: int

    unavailable_conversations: int

    total_tokens: int | None

    reported_tokens: int | None

    estimated_tokens: int | None

    coverage_percentage: float | None

    average_tokens_per_conversation: float | None


# ============================================================
# SECTION 07 - Agent Token Analytics
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioAgentTokenUsage:

    environment: str

    agent_id: str

    agent_name: str

    conversations: int

    reported_conversations: int

    estimated_conversations: int

    unavailable_conversations: int

    total_tokens: int | None

    reported_tokens: int | None

    estimated_tokens: int | None

    average_tokens_per_conversation: float | None

    token_share_percentage: float | None

    coverage_percentage: float | None


# ============================================================
# SECTION 08 - Sender Token Analytics
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioSenderTokenUsage:

    sender_object_id: str = field(repr=False)

    conversations: int

    reported_conversations: int

    estimated_conversations: int

    unavailable_conversations: int

    total_tokens: int | None

    reported_tokens: int | None

    estimated_tokens: int | None

    average_tokens_per_conversation: float | None

    coverage_percentage: float | None


# ============================================================
# SECTION 09 - Environment Token Analytics
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioEnvironmentTokenUsage:

    environment: str

    conversations: int

    reported_conversations: int

    estimated_conversations: int

    unavailable_conversations: int

    total_tokens: int | None

    reported_tokens: int | None

    estimated_tokens: int | None

    average_tokens_per_conversation: float | None

    token_share_percentage: float | None

    coverage_percentage: float | None


# ============================================================
# SECTION 10 - Token Data Quality
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioTokenDataQuality:

    source_transcript_records: int

    selected_conversations: int

    numeric_measurement_objects: int

    consistent_measurement_objects: int

    inconsistent_measurement_objects: int

    incomplete_measurement_objects: int

    invalid_token_values: int

    overlapping_measurement_activities: int

    multiple_measurement_conversations: int

    repeated_measurement_signatures: int

    duplicate_activities_removed: int

    conflicting_activity_ids: int

    conversations_with_reported_fields: int

    conversations_with_ambiguous_measurements: int

    conversations_without_visible_text: int

    conversations_without_token_data: int

    invalid_transcript_contents: int

    messages_with_unknown_sender: int

    tokenized_user_messages: int

    tokenized_agent_messages: int

    reported_input_output_missing: int

    unmapped_agent_conversations: int

    unattributed_sender_conversations: int


# ============================================================
# SECTION 11 - Complete Analytics Model
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioTokenAnalytics:

    generated_at: datetime

    period_start: datetime

    period_end: datetime

    mode: str

    environments: tuple[str, ...]

    tokenizer_encoding: str

    kpis: CopilotStudioTokenKpis

    daily_trend: tuple[
        CopilotStudioTokenDailyTrend,
        ...,
    ]

    agent_usage: tuple[
        CopilotStudioAgentTokenUsage,
        ...,
    ]

    environment_usage: tuple[
        CopilotStudioEnvironmentTokenUsage,
        ...,
    ]

    sender_usage: tuple[
        CopilotStudioSenderTokenUsage,
        ...,
    ] = field(repr=False)

    conversations: tuple[
        CopilotStudioConversationTokens,
        ...,
    ] = field(repr=False)

    data_quality: CopilotStudioTokenDataQuality


# ============================================================
# SECTION 12 - Tokenizer Initialization
# ============================================================

@lru_cache(maxsize=1)
def _get_tokenizer() -> tiktoken.Encoding:

    try:

        return tiktoken.get_encoding(
            TOKENIZER_ENCODING
        )

    except Exception:

        raise CopilotStudioTokenizerError(
            "Unable to initialize the local tokenizer."
        ) from None


def estimate_text_tokens(
    text: str,
) -> int:

    if not isinstance(text, str):

        raise TypeError(
            "Token estimation requires text."
        )

    if not text.strip():
        return 0

    if len(text) > MAX_MESSAGE_CHARACTERS:

        raise CopilotStudioTokenLimitError(
            "Message exceeds tokenization safety limit."
        )

    tokenizer = _get_tokenizer()

    try:

        return len(
            tokenizer.encode_ordinary(text)
        )

    except Exception:

        raise CopilotStudioTokenizerError(
            "Message tokenization failed."
        ) from None


# ============================================================
# SECTION 13 - Calculation Utilities
# ============================================================

def _percentage(
    numerator: int,
    denominator: int | None,
) -> float | None:

    if denominator is None or denominator <= 0:
        return None

    return round(
        numerator * 100 / denominator,
        2,
    )


def _ratio(
    numerator: int | None,
    denominator: int,
) -> float | None:

    if numerator is None or denominator <= 0:
        return None

    return round(
        numerator / denominator,
        2,
    )


def _optional_sum(
    values: Iterable[int | None],
) -> int | None:

    total = 0

    available = False

    for value in values:

        if value is not None:

            available = True

            total += value

    return total if available else None


def _token_number(
    value: Any,
) -> int | None:

    if isinstance(value, bool):
        return None

    if type(value) is int:

        if 0 <= value <= MAX_TOKEN_VALUE:
            return value

    if type(value) is float:

        if (
            math.isfinite(value)
            and value.is_integer()
            and 0 <= value <= MAX_TOKEN_VALUE
        ):

            return int(value)

    if isinstance(value, str):

        text = value.strip()

        if (
            text.isascii()
            and text.isdigit()
            and len(text) <= 13
        ):

            parsed = int(text)

            if parsed <= MAX_TOKEN_VALUE:
                return parsed

    return None


# ============================================================
# SECTION 14 - Nested Token Object Discovery
# ============================================================

def _iterate_token_objects(
    root: Any,
) -> Iterator[dict[str, Any]]:

    stack: list[tuple[Any, int]] = [
        (root, 0)
    ]

    visited = 0

    while stack:

        value, depth = stack.pop()

        visited += 1

        if visited > MAX_JSON_NODES:

            raise CopilotStudioTokenLimitError(
                "Token JSON traversal limit exceeded."
            )

        if depth > MAX_JSON_DEPTH:

            raise CopilotStudioTokenLimitError(
                "Token JSON depth limit exceeded."
            )

        if isinstance(value, dict):

            normalized = _mapping(value)

            if any(
                key in TOKEN_ALIASES
                for key in normalized
            ):

                yield normalized

            for key, item in normalized.items():

                if key in EXCLUDED_CONTENT_FIELDS:
                    continue

                if isinstance(item, (dict, list)):

                    stack.append(
                        (item, depth + 1)
                    )

                elif (
                    isinstance(item, str)
                    and key in ALLOWED_NESTED_JSON_FIELDS
                    and item.lstrip().startswith(
                        ("{", "[")
                    )
                ):

                    decoded = _decode_json(item)

                    if decoded is not None:

                        stack.append(
                            (decoded, depth + 1)
                        )

        elif isinstance(value, list):

            for item in value:

                if isinstance(item, (dict, list)):

                    stack.append(
                        (item, depth + 1)
                    )


# ============================================================
# SECTION 15 - Token Measurement Reconciliation
# ============================================================

def _reconcile_measurement(
    node: dict[str, Any],
    quality: Counter[str],
) -> CopilotStudioTokenMeasurement | None:

    values: dict[str, int] = {}

    invalid = False

    for key, canonical in TOKEN_ALIASES.items():

        if key not in node:
            continue

        raw_value = node[key]

        if raw_value is None:
            continue

        value = _token_number(raw_value)

        if value is None:

            quality["invalid_token_values"] += 1

            invalid = True

            continue

        if (
            canonical in values
            and values[canonical] != value
        ):

            invalid = True

            continue

        values[canonical] = value

    if invalid:

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if not values:

        quality[
            "incomplete_measurement_objects"
        ] += 1

        return None

    quality[
        "numeric_measurement_objects"
    ] += 1

    total = values.get("total_tokens")

    prompt = values.get("prompt_tokens")

    completion = values.get("completion_tokens")

    input_count = values.get("input_tokens")

    output_count = values.get("output_tokens")

    reasoning = values.get("reasoning_tokens")

    cached = values.get("cached_tokens")

    candidates: list[int] = []

    if total is not None:

        candidates.append(total)

    if (
        prompt is not None
        and completion is not None
    ):

        candidates.append(
            prompt + completion
        )

    if (
        input_count is not None
        and output_count is not None
    ):

        candidates.append(
            input_count + output_count
        )

    if not candidates:

        quality[
            "incomplete_measurement_objects"
        ] += 1

        return None

    if len(set(candidates)) != 1:

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    selected_total = candidates[0]

    if selected_total > MAX_TOKEN_VALUE:

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if (
        prompt is not None
        and input_count is not None
        and prompt != input_count
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if (
        completion is not None
        and output_count is not None
        and completion != output_count
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    resolved_input = (
        input_count
        if input_count is not None
        else prompt
    )

    resolved_output = (
        output_count
        if output_count is not None
        else completion
    )

    if (
        resolved_input is not None
        and resolved_input > selected_total
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if (
        resolved_output is not None
        and resolved_output > selected_total
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if (
        resolved_input is not None
        and resolved_output is not None
        and resolved_input + resolved_output
        != selected_total
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if (
        cached is not None
        and cached > (
            resolved_input
            if resolved_input is not None
            else selected_total
        )
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if (
        reasoning is not None
        and reasoning > (
            resolved_output
            if resolved_output is not None
            else selected_total
        )
    ):

        quality[
            "inconsistent_measurement_objects"
        ] += 1

        return None

    if total is not None:

        measurement_type = "reported_total"

    elif (
        input_count is not None
        and output_count is not None
    ):

        measurement_type = "input_output"

    else:

        measurement_type = "prompt_completion"

    quality[
        "consistent_measurement_objects"
    ] += 1

    return CopilotStudioTokenMeasurement(
        input_tokens=resolved_input,
        output_tokens=resolved_output,
        total_tokens=selected_total,
        cached_tokens=cached,
        reasoning_tokens=reasoning,
        measurement_type=measurement_type,
    )


# ============================================================
# SECTION 16 - Transcript Token Extraction
# ============================================================

def _extract_conversation_tokens(
    conversation: CopilotStudioConversation,
    transcript_lookup: dict[
        tuple[str, str],
        dict[str, Any],
    ],
    quality: Counter[str],
) -> CopilotStudioConversationTokens:

    seen_activities: dict[
        str,
        dict[str, Any],
    ] = {}

    measurements: list[
        CopilotStudioTokenMeasurement
    ] = []

    signatures: set[
        tuple[
            int | None,
            int | None,
            int,
        ]
    ] = set()

    numeric_objects = 0

    measurement_activities = 0

    ambiguous = False

    incomplete = False

    estimated_input = 0

    estimated_output = 0

    user_message_count = 0

    agent_message_count = 0

    invalid_content = False

    for transcript_id in conversation.transcript_ids:

        record = transcript_lookup.get(
            (
                conversation.environment,
                transcript_id,
            )
        )

        if record is None:

            raise CopilotStudioTokenValidationError(
                "Required conversation transcript unavailable."
            )

        activities = _extract_activities(
            record
        )

        if activities is None:

            quality[
                "invalid_transcript_contents"
            ] += 1

            invalid_content = True

            incomplete = True

            continue

        if len(activities) > MAX_ACTIVITIES_PER_RECORD:

            raise CopilotStudioTokenLimitError(
                "Transcript activity limit exceeded."
            )

        for raw_activity in activities:

            if not isinstance(raw_activity, dict):

                incomplete = True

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
                            "duplicate_activities_removed"
                        ] += 1

                        continue

                    quality[
                        "conflicting_activity_ids"
                    ] += 1

                    ambiguous = True

                    # Avoid counting conflicting activity
                    # payloads twice.

                    continue

                seen_activities[
                    activity_id
                ] = raw_activity

            activity_type = _normalize(
                activity.get("type")
            )

            sender = _mapping(
                activity.get("from")
            )

            role = _sender_role(sender)

            # ------------------------------------------------
            # Visible message token estimation
            # ------------------------------------------------

            if activity_type == "message":

                text = activity.get("text")

                if (
                    isinstance(text, str)
                    and text.strip()
                ):

                    if role == "User":

                        estimated_input += (
                            estimate_text_tokens(text)
                        )

                        user_message_count += 1

                    elif role == "Agent":

                        estimated_output += (
                            estimate_text_tokens(text)
                        )

                        agent_message_count += 1

                    else:

                        quality[
                            "messages_with_unknown_sender"
                        ] += 1

                        incomplete = True

            # ------------------------------------------------
            # Only inspect structured agent-side telemetry.
            # Never interpret user messages as token reports.
            # ------------------------------------------------

            if role == "User":
                continue

            if activity_type not in {
                "trace",
                "event",
                "message",
                "invoke",
            }:

                continue

            roots: list[Any] = []

            channel_data = activity.get(
                "channeldata"
            )

            if isinstance(channel_data, (dict, list)):

                roots.append(channel_data)

            if activity_type in {
                "trace",
                "event",
            }:

                value = _decode_json(
                    activity.get("value")
                )

                if value is not None:

                    roots.append(value)

            activity_objects = 0

            activity_measurements: list[
                CopilotStudioTokenMeasurement
            ] = []

            for root in roots:

                for node in _iterate_token_objects(
                    root
                ):

                    activity_objects += 1

                    numeric_objects += 1

                    measurement = (
                        _reconcile_measurement(
                            node,
                            quality,
                        )
                    )

                    if measurement is None:

                        incomplete = True

                        continue

                    signature = (
                        measurement.input_tokens,
                        measurement.output_tokens,
                        measurement.total_tokens,
                    )

                    if signature in signatures:

                        quality[
                            "repeated_measurement_signatures"
                        ] += 1

                    signatures.add(signature)

                    activity_measurements.append(
                        measurement
                    )

            if activity_objects:

                measurement_activities += 1

            if activity_objects > 1:

                quality[
                    "overlapping_measurement_activities"
                ] += 1

                ambiguous = True

            measurements.extend(
                activity_measurements
            )

    # ========================================================
    # SECTION 17 - Conversation-Level Source Selection
    # ========================================================

    quality[
        "tokenized_user_messages"
    ] += user_message_count

    quality[
        "tokenized_agent_messages"
    ] += agent_message_count

    if numeric_objects > 0:

        quality[
            "conversations_with_reported_fields"
        ] += 1

    if measurement_activities > 1:

        quality[
            "multiple_measurement_conversations"
        ] += 1

        # Multiple activities may represent independent calls
        # or overlapping summaries. Without execution identity,
        # summing them would risk double counting.

        ambiguous = True

    if len(measurements) > 1:

        ambiguous = True

    if ambiguous:

        quality[
            "conversations_with_ambiguous_measurements"
        ] += 1

    visible_text_available = (
        user_message_count > 0
        or agent_message_count > 0
    )

    if not visible_text_available:

        quality[
            "conversations_without_visible_text"
        ] += 1

    reported_input = None

    reported_output = None

    reported_total = None

    cached = None

    reasoning = None

    estimated_input_result = None

    estimated_output_result = None

    estimated_total = None

    selected_total = None

    source = "unavailable"

    if (
        len(measurements) == 1
        and numeric_objects == 1
        and not ambiguous
        and not incomplete
        and not invalid_content
    ):

        measurement = measurements[0]

        reported_input = (
            measurement.input_tokens
        )

        reported_output = (
            measurement.output_tokens
        )

        reported_total = (
            measurement.total_tokens
        )

        cached = measurement.cached_tokens

        reasoning = measurement.reasoning_tokens

        selected_total = reported_total

        source = "reported"

        if (
            reported_input is None
            or reported_output is None
        ):

            quality[
                "reported_input_output_missing"
            ] += 1

    elif visible_text_available:

        estimated_input_result = estimated_input

        estimated_output_result = estimated_output

        estimated_total = (
            estimated_input
            + estimated_output
        )

        selected_total = estimated_total

        source = "estimated"

    else:

        quality[
            "conversations_without_token_data"
        ] += 1

    if not conversation.has_agent_mapping:

        quality[
            "unmapped_agent_conversations"
        ] += 1

    if conversation.sender_object_id is None:

        quality[
            "unattributed_sender_conversations"
        ] += 1

    return CopilotStudioConversationTokens(
        environment=conversation.environment,
        transcript_ids=conversation.transcript_ids,
        agent_id=conversation.agent_id,
        agent_name=conversation.agent_name,
        sender_object_id=conversation.sender_object_id,
        started_at=conversation.started_at,
        mode=conversation.mode,
        source=source,
        reported_input_tokens=reported_input,
        reported_output_tokens=reported_output,
        reported_total_tokens=reported_total,
        estimated_input_tokens=estimated_input_result,
        estimated_output_tokens=estimated_output_result,
        estimated_total_tokens=estimated_total,
        selected_total_tokens=selected_total,
        cached_tokens=cached,
        reasoning_tokens=reasoning,
        token_measurement_objects=numeric_objects,
        token_measurement_activities=measurement_activities,
        ambiguous_measurements=ambiguous,
        incomplete_measurements=incomplete,
        user_messages_tokenized=user_message_count,
        agent_messages_tokenized=agent_message_count,
    )


# ============================================================
# SECTION 18 - Token KPI Calculations
# ============================================================

def _build_token_kpis(
    conversations: tuple[
        CopilotStudioConversationTokens,
        ...,
    ],
) -> CopilotStudioTokenKpis:

    total = len(conversations)

    reported = tuple(
        item
        for item in conversations
        if item.is_reported
    )

    estimated = tuple(
        item
        for item in conversations
        if item.is_estimated
    )

    available = tuple(
        item
        for item in conversations
        if item.is_available
    )

    selected_total = _optional_sum(
        item.selected_total_tokens
        for item in available
    )

    reported_total = _optional_sum(
        item.reported_total_tokens
        for item in reported
    )

    estimated_total = _optional_sum(
        item.estimated_total_tokens
        for item in estimated
    )

    active_agents = {
        (item.environment, item.agent_id)
        for item in available
        if (
            item.agent_id is not None
            and item.agent_name is not None
        )
    }

    senders = {
        item.sender_object_id
        for item in available
        if item.sender_object_id is not None
    }

    return CopilotStudioTokenKpis(
        total_conversations=total,
        reported_conversations=len(reported),
        estimated_conversations=len(estimated),
        unavailable_conversations=(
            total - len(available)
        ),
        ambiguous_conversations=sum(
            item.ambiguous_measurements
            for item in conversations
        ),
        total_selected_tokens=selected_total,
        reported_tokens=reported_total,
        estimated_tokens=estimated_total,
        reported_input_tokens=_optional_sum(
            item.reported_input_tokens
            for item in reported
        ),
        reported_output_tokens=_optional_sum(
            item.reported_output_tokens
            for item in reported
        ),
        estimated_input_tokens=_optional_sum(
            item.estimated_input_tokens
            for item in estimated
        ),
        estimated_output_tokens=_optional_sum(
            item.estimated_output_tokens
            for item in estimated
        ),
        reported_cached_tokens=_optional_sum(
            item.cached_tokens
            for item in reported
        ),
        reported_reasoning_tokens=_optional_sum(
            item.reasoning_tokens
            for item in reported
        ),
        reported_coverage_percentage=_percentage(
            len(reported),
            total,
        ),
        estimated_coverage_percentage=_percentage(
            len(estimated),
            total,
        ),
        overall_coverage_percentage=_percentage(
            len(available),
            total,
        ),
        reported_token_share_percentage=_percentage(
            reported_total or 0,
            selected_total,
        ),
        estimated_token_share_percentage=_percentage(
            estimated_total or 0,
            selected_total,
        ),
        average_tokens_per_measured_conversation=_ratio(
            selected_total,
            len(available),
        ),
        average_tokens_per_reported_conversation=_ratio(
            reported_total,
            len(reported),
        ),
        average_tokens_per_estimated_conversation=_ratio(
            estimated_total,
            len(estimated),
        ),
        maximum_conversation_tokens=max(
            (
                item.selected_total_tokens
                for item in available
                if item.selected_total_tokens is not None
            ),
            default=None,
        ),
        active_agents_with_token_data=len(
            active_agents
        ),
        unique_senders_with_token_data=len(
            senders
        ),
    )


# ============================================================
# SECTION 19 - Daily Token Analytics
# ============================================================

def _build_daily_trend(
    conversations: tuple[
        CopilotStudioConversationTokens,
        ...,
    ],
    start: datetime,
    end: datetime,
) -> tuple[CopilotStudioTokenDailyTrend, ...]:

    grouped: dict[
        date,
        list[CopilotStudioConversationTokens],
    ] = defaultdict(list)

    for item in conversations:

        grouped[
            item.started_at.date()
        ].append(item)

    current = start.date()

    final = (
        end - timedelta(microseconds=1)
    ).date()

    result: list[
        CopilotStudioTokenDailyTrend
    ] = []

    while current <= final:

        members = tuple(
            grouped.get(
                current,
                [],
            )
        )

        kpis = _build_token_kpis(
            members
        )

        result.append(
            CopilotStudioTokenDailyTrend(
                activity_date=current,
                conversations=kpis.total_conversations,
                reported_conversations=(
                    kpis.reported_conversations
                ),
                estimated_conversations=(
                    kpis.estimated_conversations
                ),
                unavailable_conversations=(
                    kpis.unavailable_conversations
                ),
                total_tokens=kpis.total_selected_tokens,
                reported_tokens=kpis.reported_tokens,
                estimated_tokens=kpis.estimated_tokens,
                coverage_percentage=(
                    kpis.overall_coverage_percentage
                ),
                average_tokens_per_conversation=(
                    kpis.average_tokens_per_measured_conversation
                ),
            )
        )

        current += timedelta(days=1)

    return tuple(result)


# ============================================================
# SECTION 20 - Agent-Wise Token Analytics
# ============================================================

def _build_agent_usage(
    conversations: tuple[
        CopilotStudioConversationTokens,
        ...,
    ],
    inventory: CopilotStudioAgentInventory,
    total_tokens: int | None,
) -> tuple[CopilotStudioAgentTokenUsage, ...]:

    grouped: dict[
        tuple[str, str],
        list[CopilotStudioConversationTokens],
    ] = defaultdict(list)

    for item in conversations:

        if (
            item.agent_id is None
            or item.agent_name is None
        ):
            continue

        grouped[
            (
                item.environment,
                item.agent_id,
            )
        ].append(item)

    results: list[
        CopilotStudioAgentTokenUsage
    ] = []

    for agent in inventory.agents:

        members = tuple(
            grouped.get(
                agent.identity,
                [],
            )
        )

        kpis = _build_token_kpis(members)

        results.append(
            CopilotStudioAgentTokenUsage(
                environment=agent.environment,
                agent_id=agent.agent_id,
                agent_name=agent.name,
                conversations=kpis.total_conversations,
                reported_conversations=(
                    kpis.reported_conversations
                ),
                estimated_conversations=(
                    kpis.estimated_conversations
                ),
                unavailable_conversations=(
                    kpis.unavailable_conversations
                ),
                total_tokens=kpis.total_selected_tokens,
                reported_tokens=kpis.reported_tokens,
                estimated_tokens=kpis.estimated_tokens,
                average_tokens_per_conversation=(
                    kpis.average_tokens_per_measured_conversation
                ),
                token_share_percentage=(
                    _percentage(
                        kpis.total_selected_tokens,
                        total_tokens,
                    )
                    if kpis.total_selected_tokens is not None
                    else None
                ),
                coverage_percentage=(
                    kpis.overall_coverage_percentage
                ),
            )
        )

    return tuple(
        sorted(
            results,
            key=lambda item: (
                item.total_tokens is None,
                -(item.total_tokens or 0),
                item.agent_name.casefold(),
                item.environment,
                item.agent_id,
            ),
        )
    )


# ============================================================
# SECTION 21 - Employee Sender Token Analytics
# ============================================================

def _build_sender_usage(
    conversations: tuple[
        CopilotStudioConversationTokens,
        ...,
    ],
) -> tuple[CopilotStudioSenderTokenUsage, ...]:

    grouped: dict[
        str,
        list[CopilotStudioConversationTokens],
    ] = defaultdict(list)

    for item in conversations:

        if item.sender_object_id is None:
            continue

        grouped[
            item.sender_object_id
        ].append(item)

    results: list[
        CopilotStudioSenderTokenUsage
    ] = []

    for sender_id, members in grouped.items():

        kpis = _build_token_kpis(
            tuple(members)
        )

        results.append(
            CopilotStudioSenderTokenUsage(
                sender_object_id=sender_id,
                conversations=kpis.total_conversations,
                reported_conversations=(
                    kpis.reported_conversations
                ),
                estimated_conversations=(
                    kpis.estimated_conversations
                ),
                unavailable_conversations=(
                    kpis.unavailable_conversations
                ),
                total_tokens=kpis.total_selected_tokens,
                reported_tokens=kpis.reported_tokens,
                estimated_tokens=kpis.estimated_tokens,
                average_tokens_per_conversation=(
                    kpis.average_tokens_per_measured_conversation
                ),
                coverage_percentage=(
                    kpis.overall_coverage_percentage
                ),
            )
        )

    return tuple(
        sorted(
            results,
            key=lambda item: (
                item.total_tokens is None,
                -(item.total_tokens or 0),
                item.sender_object_id,
            ),
        )
    )


# ============================================================
# SECTION 22 - Environment Token Analytics
# ============================================================

def _build_environment_usage(
    conversations: tuple[
        CopilotStudioConversationTokens,
        ...,
    ],
    environments: tuple[str, ...],
    total_tokens: int | None,
) -> tuple[CopilotStudioEnvironmentTokenUsage, ...]:

    results: list[
        CopilotStudioEnvironmentTokenUsage
    ] = []

    for environment in environments:

        members = tuple(
            item
            for item in conversations
            if item.environment == environment
        )

        kpis = _build_token_kpis(members)

        results.append(
            CopilotStudioEnvironmentTokenUsage(
                environment=environment,
                conversations=kpis.total_conversations,
                reported_conversations=(
                    kpis.reported_conversations
                ),
                estimated_conversations=(
                    kpis.estimated_conversations
                ),
                unavailable_conversations=(
                    kpis.unavailable_conversations
                ),
                total_tokens=kpis.total_selected_tokens,
                reported_tokens=kpis.reported_tokens,
                estimated_tokens=kpis.estimated_tokens,
                average_tokens_per_conversation=(
                    kpis.average_tokens_per_measured_conversation
                ),
                token_share_percentage=(
                    _percentage(
                        kpis.total_selected_tokens,
                        total_tokens,
                    )
                    if kpis.total_selected_tokens is not None
                    else None
                ),
                coverage_percentage=(
                    kpis.overall_coverage_percentage
                ),
            )
        )

    return tuple(results)


# ============================================================
# SECTION 23 - Complete Token Analytics Construction
# ============================================================

def build_copilot_studio_token_analytics(
    records: Iterable[
        tuple[str, dict[str, Any]]
    ],
    *,
    agent_inventory: CopilotStudioAgentInventory,
    start_date: datetime,
    end_date: datetime,
    mode: str = "business",
) -> CopilotStudioTokenAnalytics:

    start, end = _validate_period(
        start_date,
        end_date,
    )

    selected_mode = _validate_mode(mode)

    quality: Counter[str] = Counter()

    transcript_lookup: dict[
        tuple[str, str],
        dict[str, Any],
    ] = {}

    for environment, record in records:

        quality["source_transcript_records"] += 1

        if (
            quality["source_transcript_records"]
            > MAX_TRANSCRIPT_RECORDS
        ):

            raise CopilotStudioTokenLimitError(
                "Maximum transcript limit exceeded."
            )

        if environment not in agent_inventory.environments:

            raise CopilotStudioTokenValidationError(
                "Unexpected transcript environment."
            )

        if not isinstance(record, dict):

            raise CopilotStudioTokenValidationError(
                "Invalid transcript structure."
            )

        transcript_id = _identifier(
            record.get(
                "conversationtranscriptid"
            )
        )

        if transcript_id is None:

            raise CopilotStudioTokenValidationError(
                "Invalid transcript identifier."
            )

        key = (
            environment,
            transcript_id,
        )

        existing = transcript_lookup.get(key)

        if existing is not None:

            if existing != record:

                raise CopilotStudioTokenValidationError(
                    "Conflicting transcript records."
                )

            continue

        transcript_lookup[key] = record

    # Reuse the existing conversation service for grouping,
    # mode filtering, session reconciliation and identities.

    analytics: CopilotStudioConversationAnalytics = (
        build_copilot_studio_conversation_analytics(
            (
                (environment, record)
                for (
                    environment,
                    _,
                ), record in transcript_lookup.items()
            ),
            agent_inventory=agent_inventory,
            start_date=start,
            end_date=end,
            mode=selected_mode,
        )
    )

    conversations: list[
        CopilotStudioConversationTokens
    ] = []

    for conversation in analytics.conversations:

        item = _extract_conversation_tokens(
            conversation,
            transcript_lookup,
            quality,
        )

        conversations.append(item)

    # Release references to raw transcripts after extraction.

    transcript_lookup.clear()

    selected = tuple(conversations)

    kpis = _build_token_kpis(selected)

    if (
        kpis.reported_conversations
        + kpis.estimated_conversations
        + kpis.unavailable_conversations
        != kpis.total_conversations
    ):

        raise CopilotStudioTokenValidationError(
            "Token source reconciliation failed."
        )

    if kpis.total_selected_tokens is not None:

        expected = (
            (kpis.reported_tokens or 0)
            + (kpis.estimated_tokens or 0)
        )

        if expected != kpis.total_selected_tokens:

            raise CopilotStudioTokenValidationError(
                "Token total reconciliation failed."
            )

    daily_trend = _build_daily_trend(
        selected,
        start,
        end,
    )

    agent_usage = _build_agent_usage(
        selected,
        agent_inventory,
        kpis.total_selected_tokens,
    )

    sender_usage = _build_sender_usage(
        selected
    )

    environment_usage = _build_environment_usage(
        selected,
        analytics.environments,
        kpis.total_selected_tokens,
    )

    data_quality = CopilotStudioTokenDataQuality(
        source_transcript_records=quality[
            "source_transcript_records"
        ],
        selected_conversations=len(selected),
        numeric_measurement_objects=quality[
            "numeric_measurement_objects"
        ],
        consistent_measurement_objects=quality[
            "consistent_measurement_objects"
        ],
        inconsistent_measurement_objects=quality[
            "inconsistent_measurement_objects"
        ],
        incomplete_measurement_objects=quality[
            "incomplete_measurement_objects"
        ],
        invalid_token_values=quality[
            "invalid_token_values"
        ],
        overlapping_measurement_activities=quality[
            "overlapping_measurement_activities"
        ],
        multiple_measurement_conversations=quality[
            "multiple_measurement_conversations"
        ],
        repeated_measurement_signatures=quality[
            "repeated_measurement_signatures"
        ],
        duplicate_activities_removed=quality[
            "duplicate_activities_removed"
        ],
        conflicting_activity_ids=quality[
            "conflicting_activity_ids"
        ],
        conversations_with_reported_fields=quality[
            "conversations_with_reported_fields"
        ],
        conversations_with_ambiguous_measurements=quality[
            "conversations_with_ambiguous_measurements"
        ],
        conversations_without_visible_text=quality[
            "conversations_without_visible_text"
        ],
        conversations_without_token_data=quality[
            "conversations_without_token_data"
        ],
        invalid_transcript_contents=quality[
            "invalid_transcript_contents"
        ],
        messages_with_unknown_sender=quality[
            "messages_with_unknown_sender"
        ],
        tokenized_user_messages=quality[
            "tokenized_user_messages"
        ],
        tokenized_agent_messages=quality[
            "tokenized_agent_messages"
        ],
        reported_input_output_missing=quality[
            "reported_input_output_missing"
        ],
        unmapped_agent_conversations=quality[
            "unmapped_agent_conversations"
        ],
        unattributed_sender_conversations=quality[
            "unattributed_sender_conversations"
        ],
    )

    return CopilotStudioTokenAnalytics(
        generated_at=datetime.now(timezone.utc),
        period_start=start,
        period_end=end,
        mode=selected_mode,
        environments=analytics.environments,
        tokenizer_encoding=TOKENIZER_ENCODING,
        kpis=kpis,
        daily_trend=daily_trend,
        agent_usage=agent_usage,
        sender_usage=sender_usage,
        environment_usage=environment_usage,
        conversations=selected,
        data_quality=data_quality,
    )


# ============================================================
# SECTION 24 - Live Dataverse Token Analytics
# ============================================================

def get_copilot_studio_token_analytics(
    *,
    environment: str | None = None,
    days: int = DEFAULT_REPORTING_DAYS,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    mode: str = "business",
    agent_inventory: CopilotStudioAgentInventory | None = None,
) -> CopilotStudioTokenAnalytics:

    selected_mode = _validate_mode(mode)

    if start_date is None and end_date is None:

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

    return build_copilot_studio_token_analytics(
        records,
        agent_inventory=agent_inventory,
        start_date=start,
        end_date=end,
        mode=selected_mode,
    )