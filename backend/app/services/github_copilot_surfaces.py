from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable
from datetime import date, timedelta
from typing import Any

from app.core.config import settings

from app.integrations.github_copilot_client import (
    GitHubCopilotClient,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

REPORTING_DAYS = 28

REPORT_PERIOD = "D28"

USERS_REPORT_ENDPOINT = (
    "/copilot/metrics/reports/users-28-day/latest"
)

MAX_DIMENSION_LENGTH = 255

MAX_REPORT_FILES = 100

MAX_BIGINT = 9_223_372_036_854_775_807


# ============================================================
# SECTION 02 - Service Exception
# ============================================================

class GitHubCopilotSurfaceError(RuntimeError):
    """
    Safe GitHub Copilot surface analytics exception.
    """


# ============================================================
# SECTION 03 - Supported Dimensions
# ============================================================

SURFACE_DIMENSIONS: dict[str, tuple[str, ...]] = {
    "totals_by_ide": (
        "ide",
    ),

    "totals_by_feature": (
        "feature",
    ),

    "totals_by_language_feature": (
        "language",
        "feature",
    ),

    "totals_by_language_model": (
        "language",
        "model",
    ),

    "totals_by_model_feature": (
        "model",
        "feature",
    ),

    "totals_by_plugin": (
        "plugin",
    ),

    "totals_by_skill": (
        "skill",
    ),

    "totals_by_mcp": (
        "mcp",
    ),

    "totals_by_slash_cmd": (
        "slash_cmd",
    ),

    "totals_by_client": (
        "client",
    ),
}


# ============================================================
# SECTION 04 - Activity Metrics
# ============================================================

ACTIVITY_METRICS = (
    "user_initiated_interaction_count",
    "code_generation_activity_count",
    "code_acceptance_activity_count",
    "loc_added_sum",
    "loc_deleted_sum",
    "loc_suggested_to_add_sum",
    "loc_suggested_to_delete_sum",
    "interaction_count",
    "session_count",
    "request_count",
    "prompt_count",
)


# ============================================================
# SECTION 05 - Token Metrics
# ============================================================

TOKEN_METRICS = (
    "prompt_tokens_sum",
    "output_tokens_sum",
    "total_tokens",
)

TOKEN_DIMENSIONS = (
    "client",
    "client_model",
    "cli",
)


# ============================================================
# SECTION 06 - Developer Usage Flags
# ============================================================

SURFACE_FLAGS = (
    "used_chat",
    "used_agent",
    "used_cli",
    "used_copilot_app",
    "used_copilot_cloud_agent",
    "used_copilot_coding_agent",
    "used_local_byok",
)


# ============================================================
# SECTION 07 - Integer Validation
# ============================================================

def _count(
    value: Any,
) -> int | None:

    if value is None:
        return None

    if type(value) is not int:
        raise GitHubCopilotSurfaceError(
            "Invalid GitHub numeric metric."
        )

    if value < 0:
        raise GitHubCopilotSurfaceError(
            "Negative GitHub numeric metric."
        )

    if value > MAX_BIGINT:
        raise GitHubCopilotSurfaceError(
            "GitHub metric exceeds storage limits."
        )

    return value


# ============================================================
# SECTION 08 - Developer Identifier Validation
# ============================================================

def _developer_id(
    value: Any,
) -> int:

    if isinstance(value, str):

        value = value.strip()

        if (
            not value.isascii()
            or not value.isdigit()
            or len(value) > 19
        ):
            raise GitHubCopilotSurfaceError(
                "Invalid GitHub developer identifier."
            )

        value = int(value)

    if (
        type(value) is not int
        or value <= 0
        or value > MAX_BIGINT
    ):
        raise GitHubCopilotSurfaceError(
            "Invalid GitHub developer identifier."
        )

    return value


# ============================================================
# SECTION 09 - Text Validation
# ============================================================

def _text(
    value: Any,
    *,
    required: bool = False,
) -> str | None:

    if value is None:

        if required:
            raise GitHubCopilotSurfaceError(
                "Required surface dimension is missing."
            )

        return None

    if not isinstance(value, str):
        raise GitHubCopilotSurfaceError(
            "Invalid surface dimension type."
        )

    value = value.strip()

    if not value:

        if required:
            raise GitHubCopilotSurfaceError(
                "Empty GitHub surface dimension."
            )

        return None

    if len(value) > MAX_DIMENSION_LENGTH:
        raise GitHubCopilotSurfaceError(
            "Surface dimension exceeds maximum length."
        )

    if any(
        ord(character) < 32
        or ord(character) == 127
        for character in value
    ):
        raise GitHubCopilotSurfaceError(
            "Invalid characters in surface dimension."
        )

    return value


# ============================================================
# SECTION 10 - Date Validation
# ============================================================

def _report_date(
    value: Any,
) -> date:

    if type(value) is date:
        return value

    if not isinstance(value, str):
        raise GitHubCopilotSurfaceError(
            "Reporting date is missing."
        )

    try:
        parsed = date.fromisoformat(value)

    except ValueError:
        raise GitHubCopilotSurfaceError(
            "Invalid reporting date."
        ) from None

    if parsed.isoformat() != value:
        raise GitHubCopilotSurfaceError(
            "Unexpected reporting date format."
        )

    return parsed


# ============================================================
# SECTION 11 - Boolean Validation
# ============================================================

def _boolean(
    value: Any,
) -> bool | None:

    if value is None:
        return None

    if type(value) is not bool:
        raise GitHubCopilotSurfaceError(
            "Invalid GitHub boolean value."
        )

    return value


# ============================================================
# SECTION 12 - Reporting Period Validation
# ============================================================

def _validate_period(
    report_start: date,
    report_end: date,
) -> None:

    if report_end < report_start:
        raise GitHubCopilotSurfaceError(
            "Invalid GitHub reporting period."
        )

    duration = (
        report_end - report_start
    ).days + 1

    if duration != REPORTING_DAYS:
        raise GitHubCopilotSurfaceError(
            "Expected a 28-day reporting period."
        )


# ============================================================
# SECTION 13 - Activity Metric Extraction
# ============================================================

def _extract_metrics(
    entry: dict[str, Any],
) -> dict[str, int | None]:

    return {
        metric: _count(
            entry.get(metric)
        )
        for metric in ACTIVITY_METRICS
    }


# ============================================================
# SECTION 14 - Token Field Resolution
# ============================================================

def _resolve_token_count(
    token_usage: dict[str, Any],
    fields: tuple[str, ...],
) -> int | None:

    values = []

    for field in fields:

        if field not in token_usage:
            continue

        value = _count(
            token_usage.get(field)
        )

        if value is not None:
            values.append(value)

    if not values:
        return None

    if len(set(values)) > 1:
        raise GitHubCopilotSurfaceError(
            "Conflicting GitHub token metrics."
        )

    return values[0]


# ============================================================
# SECTION 15 - Token Usage Extraction
# ============================================================

def _extract_token_metrics(
    entry: dict[str, Any],
) -> dict[str, int | None]:

    token_usage = entry.get("token_usage")

    if token_usage is None:
        token_usage = {}

    if not isinstance(token_usage, dict):
        raise GitHubCopilotSurfaceError(
            "Invalid GitHub token usage structure."
        )

    prompt_tokens = _resolve_token_count(
        token_usage,
        (
            "prompt_tokens_sum",
            "input_tokens",
            "total_input_tokens",
            "total_prompt_tokens",
        ),
    )

    output_tokens = _resolve_token_count(
        token_usage,
        (
            "output_tokens_sum",
            "output_tokens",
            "total_output_tokens",
            "total_generated_tokens",
        ),
    )

    reported_total = _resolve_token_count(
        token_usage,
        (
            "total_tokens",
        ),
    )

    total_tokens = reported_total

    if (
        prompt_tokens is not None
        and output_tokens is not None
    ):

        calculated_total = _count(
            prompt_tokens + output_tokens
        )

        if (
            reported_total is not None
            and reported_total != calculated_total
        ):
            raise GitHubCopilotSurfaceError(
                "Inconsistent GitHub token total."
            )

        total_tokens = calculated_total

    return {
        "prompt_tokens_sum": prompt_tokens,
        "output_tokens_sum": output_tokens,
        "total_tokens": total_tokens,
    }


# ============================================================
# SECTION 16 - Average Tokens Per Request
# ============================================================

def _average_tokens_per_request(
    total_tokens: int | None,
    request_count: int | None,
) -> float | None:

    if (
        total_tokens is None
        or request_count is None
        or request_count <= 0
    ):
        return None

    return round(
        total_tokens / request_count,
        2,
    )


# ============================================================
# SECTION 17 - IDE and Plugin Version Extraction
# ============================================================

def _extract_ide_versions(
    entry: dict[str, Any],
) -> dict[str, str | None]:

    ide_version = entry.get(
        "last_known_ide_version"
    )

    plugin_version = entry.get(
        "last_known_plugin_version"
    )

    if ide_version is None:
        ide_version = {}

    if plugin_version is None:
        plugin_version = {}

    if not isinstance(ide_version, dict):
        raise GitHubCopilotSurfaceError(
            "Invalid IDE version information."
        )

    if not isinstance(plugin_version, dict):
        raise GitHubCopilotSurfaceError(
            "Invalid IDE plugin information."
        )

    return {
        "ide_version": _text(
            ide_version.get("ide_version")
        ),

        "ide_version_sampled_at": _text(
            ide_version.get("sampled_at")
        ),

        "plugin_name": _text(
            plugin_version.get("plugin")
        ),

        "plugin_version": _text(
            plugin_version.get("plugin_version")
        ),

        "plugin_version_sampled_at": _text(
            plugin_version.get("sampled_at")
        ),
    }


# ============================================================
# SECTION 18 - Standard Dimension Normalization
# ============================================================

def _normalize_dimension_entry(
    *,
    dimension: str,
    entry: dict[str, Any],
    github_user_id: int,
    usage_date: date,
) -> dict[str, Any]:

    dimension_fields = SURFACE_DIMENSIONS[
        dimension
    ]

    normalized_dimensions = {}

    for field in dimension_fields:

        value = entry.get(field)

        if value is None and field == "client":
            value = entry.get("client_type")

        if value is None and field == "mcp":
            value = entry.get("mcp_server")

        if value is None and field == "slash_cmd":
            value = entry.get("slash_command")

        # Preserve usage records where GitHub reports
        # a model without an associated feature name.

        if (
            dimension == "totals_by_model_feature"
            and field == "feature"
            and isinstance(value, str)
            and not value.strip()
        ):
            value = "Unspecified Feature"

        normalized_dimensions[field] = _text(
            value,
            required=True,
        )

    metrics = _extract_metrics(entry)

    versions = None

    if dimension == "totals_by_ide":

        versions = _extract_ide_versions(
            entry
        )

    if dimension == "totals_by_client":

        metrics.update(
            _extract_token_metrics(entry)
        )

    return {
        "github_user_id": github_user_id,

        "usage_date": usage_date,

        "dimension_type": dimension.removeprefix(
            "totals_by_"
        ),

        "dimensions": normalized_dimensions,

        "metrics": metrics,

        "versions": versions,
    }


# ============================================================
# SECTION 19 - Client Model Token Normalization
# ============================================================

def _normalize_client_models(
    *,
    client_entry: dict[str, Any],
    client_name: str,
    github_user_id: int,
    usage_date: date,
) -> list[dict[str, Any]]:

    models = client_entry.get(
        "totals_by_model"
    )

    if models is None:
        return []

    if not isinstance(models, list):
        raise GitHubCopilotSurfaceError(
            "Invalid client model breakdown."
        )

    normalized = []

    for model_entry in models:

        if not isinstance(model_entry, dict):
            raise GitHubCopilotSurfaceError(
                "Invalid client model record."
            )

        model = _text(
            model_entry.get("model"),
            required=True,
        )

        selection_mode = _text(
            model_entry.get(
                "model_selection_mode"
            )
        )

        custom_model = _boolean(
            model_entry.get(
                "is_custom_enterprise_model"
            )
        )

        metrics = _extract_metrics(
            model_entry
        )

        metrics.update(
            _extract_token_metrics(
                model_entry
            )
        )

        normalized.append({
            "github_user_id": github_user_id,

            "usage_date": usage_date,

            "dimension_type": "client_model",

            "dimensions": {
                "client": client_name,

                "model": model,

                "model_selection_mode": (
                    selection_mode
                ),

                "is_custom_enterprise_model": (
                    custom_model
                ),
            },

            "metrics": metrics,

            "versions": None,
        })

    return normalized


# ============================================================
# SECTION 20 - CLI Usage Normalization
# ============================================================

def _normalize_cli(
    *,
    entry: dict[str, Any],
    github_user_id: int,
    usage_date: date,
) -> dict[str, Any]:

    version = entry.get(
        "last_known_cli_version"
    )

    if version is None:
        version = {}

    if not isinstance(version, dict):
        raise GitHubCopilotSurfaceError(
            "Invalid CLI version information."
        )

    metrics = _extract_metrics(entry)

    metrics.update(
        _extract_token_metrics(entry)
    )

    return {
        "github_user_id": github_user_id,

        "usage_date": usage_date,

        "dimension_type": "cli",

        "dimensions": {
            "client": "cli",
        },

        "metrics": metrics,

        "versions": {
            "cli_version": _text(
                version.get("cli_version")
            ),

            "cli_version_sampled_at": _text(
                version.get("sampled_at")
            ),
        },
    }


# ============================================================
# SECTION 21 - Developer Daily Record Normalization
# ============================================================

def normalize_surface_record(
    record: dict[str, Any],
    *,
    report_start: date,
    report_end: date,
) -> dict[str, Any]:

    if not isinstance(record, dict):
        raise GitHubCopilotSurfaceError(
            "Invalid developer usage record."
        )

    github_user_id = _developer_id(
        record.get("user_id")
    )

    usage_date = _report_date(
        record.get("day")
    )

    if not (
        report_start
        <= usage_date
        <= report_end
    ):
        raise GitHubCopilotSurfaceError(
            "Usage date outside reporting period."
        )

    surface_flags = {
        flag: _boolean(
            record.get(flag)
        )
        for flag in SURFACE_FLAGS
    }

    entries = []

    present_dimensions = set()

    for dimension in SURFACE_DIMENSIONS:

        if dimension not in record:
            continue

        raw_entries = record.get(dimension)

        if raw_entries is None:
            continue

        if not isinstance(raw_entries, list):
            raise GitHubCopilotSurfaceError(
                f"Invalid structure for {dimension}."
            )

        present_dimensions.add(
            dimension.removeprefix("totals_by_")
        )

        for raw_entry in raw_entries:

            if not isinstance(raw_entry, dict):
                raise GitHubCopilotSurfaceError(
                    f"Invalid entry for {dimension}."
                )

            normalized_entry = (
                _normalize_dimension_entry(
                    dimension=dimension,
                    entry=raw_entry,
                    github_user_id=github_user_id,
                    usage_date=usage_date,
                )
            )

            entries.append(normalized_entry)

            if dimension == "totals_by_client":

                if (
                    raw_entry.get("totals_by_model")
                    is not None
                ):
                    present_dimensions.add(
                        "client_model"
                    )

                model_entries = (
                    _normalize_client_models(
                        client_entry=raw_entry,

                        client_name=(
                            normalized_entry[
                                "dimensions"
                            ]["client"]
                        ),

                        github_user_id=github_user_id,

                        usage_date=usage_date,
                    )
                )

                entries.extend(model_entries)

    cli = record.get("totals_by_cli")

    if cli is not None:

        if not isinstance(cli, dict):
            raise GitHubCopilotSurfaceError(
                "Invalid CLI reporting structure."
            )

        present_dimensions.add("cli")

        if cli:

            entries.append(
                _normalize_cli(
                    entry=cli,
                    github_user_id=github_user_id,
                    usage_date=usage_date,
                )
            )

    return {
        "github_user_id": github_user_id,

        "usage_date": usage_date,

        "client_telemetry_present": _boolean(
            record.get("client_telemetry_present")
        ),

        "surface_flags": surface_flags,

        "present_dimensions": sorted(
            present_dimensions
        ),

        "entries": entries,
    }


# ============================================================
# SECTION 22 - Supported Grouping Fields
# ============================================================

def _dimension_fields(
    dimension_type: str,
) -> tuple[str, ...]:

    if dimension_type == "client_model":

        return (
            "client",
            "model",
            "model_selection_mode",
            "is_custom_enterprise_model",
        )

    if dimension_type == "cli":
        return ("client",)

    source = f"totals_by_{dimension_type}"

    if source not in SURFACE_DIMENSIONS:
        raise GitHubCopilotSurfaceError(
            "Unsupported surface dimension."
        )

    return SURFACE_DIMENSIONS[source]


# ============================================================
# SECTION 23 - Surface Dimension Aggregation
# ============================================================

def aggregate_surface_dimension(
    entries: Iterable[dict[str, Any]],
    dimension_type: str,
    *,
    group_by: tuple[str, ...] | None = None,
) -> list[dict[str, Any]]:

    available_fields = _dimension_fields(
        dimension_type
    )

    if group_by is None:
        group_by = available_fields

    if (
        not group_by
        or len(set(group_by)) != len(group_by)
        or not set(group_by).issubset(
            available_fields
        )
    ):
        raise GitHubCopilotSurfaceError(
            "Unsupported surface grouping."
        )

    groups = {}

    for entry in entries:

        if entry["dimension_type"] != dimension_type:
            continue

        key = tuple(
            entry["dimensions"][field]
            for field in group_by
        )

        if key not in groups:

            groups[key] = {
                "dimensions": dict(
                    zip(group_by, key)
                ),

                "developers": set(),

                "active_developers": set(),

                "reporting_days": set(),

                "metrics": defaultdict(int),

                "observations": defaultdict(int),

                "records": 0,

                "paired_tokens": 0,

                "paired_requests": 0,

                "paired_records": 0,
            }

        group = groups[key]

        group["developers"].add(
            entry["github_user_id"]
        )

        group["reporting_days"].add(
            entry["usage_date"]
        )

        group["records"] += 1

        positive_activity = False

        for metric, value in entry["metrics"].items():

            if value is None:
                continue

            group["metrics"][metric] += value

            group["observations"][metric] += 1

            if value > 0:
                positive_activity = True

        if positive_activity:

            group["active_developers"].add(
                entry["github_user_id"]
            )

        if dimension_type in TOKEN_DIMENSIONS:

            total_tokens = entry[
                "metrics"
            ].get("total_tokens")

            request_count = entry[
                "metrics"
            ].get("request_count")

            if (
                total_tokens is not None
                and request_count is not None
                and request_count > 0
            ):

                group["paired_tokens"] += (
                    total_tokens
                )

                group["paired_requests"] += (
                    request_count
                )

                group["paired_records"] += 1

    metric_names = ACTIVITY_METRICS

    if dimension_type in TOKEN_DIMENSIONS:

        metric_names = (
            *ACTIVITY_METRICS,
            *TOKEN_METRICS,
        )

    result = []

    for group in groups.values():

        totals = {}

        observations = {}

        for metric in metric_names:

            observed = group[
                "observations"
            ].get(metric, 0)

            observations[metric] = observed

            totals[metric] = (
                group["metrics"][metric]
                if observed > 0
                else None
            )

        if dimension_type in TOKEN_DIMENSIONS:

            totals["avg_tokens_per_request"] = (
                _average_tokens_per_request(
                    group["paired_tokens"],
                    group["paired_requests"],
                )
            )

            observations[
                "avg_tokens_per_request"
            ] = group["paired_records"]

        result.append({
            "dimensions": group["dimensions"],

            "developers_with_records": len(
                group["developers"]
            ),

            "developers_with_positive_activity": len(
                group["active_developers"]
            ),

            "reporting_days": len(
                group["reporting_days"]
            ),

            "records": group["records"],

            "metrics": totals,

            "metric_observations": observations,
        })

    result.sort(
        key=lambda item: (
            -(
                item["metrics"].get("total_tokens")
                or 0
            ),

            -(
                item["metrics"].get(
                    "user_initiated_interaction_count"
                )
                or 0
            ),

            -(
                item["metrics"].get(
                    "code_generation_activity_count"
                )
                or 0
            ),

            -(
                item["metrics"].get(
                    "interaction_count"
                )
                or 0
            ),

            tuple(
                str(value)
                for value in item[
                    "dimensions"
                ].values()
            ),
        )
    )

    return result


# ============================================================
# SECTION 24 - Developer Surface Adoption
# ============================================================

def aggregate_surface_flags(
    daily_records: Iterable[dict[str, Any]],
) -> dict[str, dict[str, int | None]]:

    developers = {
        flag: set()
        for flag in SURFACE_FLAGS
    }

    reporting_developers = {
        flag: set()
        for flag in SURFACE_FLAGS
    }

    positive_records = {
        flag: 0
        for flag in SURFACE_FLAGS
    }

    observations = {
        flag: 0
        for flag in SURFACE_FLAGS
    }

    for record in daily_records:

        github_user_id = record[
            "github_user_id"
        ]

        for flag in SURFACE_FLAGS:

            value = record[
                "surface_flags"
            ].get(flag)

            if value is None:
                continue

            observations[flag] += 1

            reporting_developers[flag].add(
                github_user_id
            )

            if value is True:

                positive_records[flag] += 1

                developers[flag].add(
                    github_user_id
                )

    result = {}

    for flag in SURFACE_FLAGS:

        available = observations[flag] > 0

        result[flag] = {
            "unique_developers": (
                len(developers[flag])
                if available
                else None
            ),

            "developers_with_reports": (
                len(reporting_developers[flag])
                if available
                else None
            ),

            "positive_records": (
                positive_records[flag]
                if available
                else None
            ),

            "observations": observations[flag],
        }

    return result


# ============================================================
# SECTION 25 - Token Summary
# ============================================================

def build_token_summary(
    entries: Iterable[dict[str, Any]],
    *,
    dimension_type: str = "client",
) -> dict[str, Any]:

    if dimension_type not in (
        "client",
        "client_model",
    ):
        raise GitHubCopilotSurfaceError(
            "Invalid token summary source."
        )

    totals = defaultdict(int)

    observations = defaultdict(int)

    developers = set()

    reporting_days = set()

    clients = set()

    models = set()

    records = 0

    paired_tokens = 0

    paired_requests = 0

    paired_records = 0

    for entry in entries:

        if (
            entry["dimension_type"]
            != dimension_type
        ):
            continue

        records += 1

        metrics = entry["metrics"]

        dimensions = entry["dimensions"]

        developers.add(
            entry["github_user_id"]
        )

        reporting_days.add(
            entry["usage_date"]
        )

        if dimensions.get("client"):
            clients.add(dimensions["client"])

        if dimensions.get("model"):
            models.add(dimensions["model"])

        for field in (
            "request_count",
            "session_count",
            *TOKEN_METRICS,
        ):

            value = metrics.get(field)

            if value is None:
                continue

            totals[field] += value

            observations[field] += 1

        total_tokens = metrics.get(
            "total_tokens"
        )

        request_count = metrics.get(
            "request_count"
        )

        if (
            total_tokens is not None
            and request_count is not None
            and request_count > 0
        ):

            paired_tokens += total_tokens

            paired_requests += request_count

            paired_records += 1

    def reported(
        field: str,
    ) -> int | None:

        if observations[field] == 0:
            return None

        return totals[field]

    return {
        "source": dimension_type,

        "records": records,

        "unique_developers": len(developers),

        "reporting_days": len(reporting_days),

        "client_count": len(clients),

        "model_count": (
            len(models)
            if dimension_type == "client_model"
            else None
        ),

        "request_count": reported(
            "request_count"
        ),

        "session_count": reported(
            "session_count"
        ),

        "prompt_tokens_sum": reported(
            "prompt_tokens_sum"
        ),

        "output_tokens_sum": reported(
            "output_tokens_sum"
        ),

        "total_tokens": reported(
            "total_tokens"
        ),

        "avg_tokens_per_request": (
            _average_tokens_per_request(
                paired_tokens,
                paired_requests,
            )
        ),

        "token_reporting_records": observations[
            "total_tokens"
        ],

        "paired_reporting_records": paired_records,

        "complete_token_coverage": (
            records > 0
            and observations["total_tokens"] == records
        ),

        "complete_average_coverage": (
            records > 0
            and paired_records == records
        ),
    }


# ============================================================
# SECTION 26 - Daily Token Usage
# ============================================================

def build_daily_token_usage(
    entries: Iterable[dict[str, Any]],
    *,
    report_start: date,
    report_end: date,
) -> list[dict[str, Any]]:

    grouped = defaultdict(list)

    for entry in entries:

        if entry["dimension_type"] == "client":

            grouped[
                entry["usage_date"]
            ].append(entry)

    result = []

    current = report_start

    while current <= report_end:

        daily_entries = grouped.get(
            current,
            [],
        )

        summary = build_token_summary(
            daily_entries,
            dimension_type="client",
        )

        result.append({
            "day": current,

            "observed": bool(daily_entries),

            "request_count": summary[
                "request_count"
            ],

            "session_count": summary[
                "session_count"
            ],

            "prompt_tokens_sum": summary[
                "prompt_tokens_sum"
            ],

            "output_tokens_sum": summary[
                "output_tokens_sum"
            ],

            "total_tokens": summary[
                "total_tokens"
            ],

            "avg_tokens_per_request": summary[
                "avg_tokens_per_request"
            ],

            "developers_with_records": summary[
                "unique_developers"
            ],

            "client_count": summary[
                "client_count"
            ],

            "complete_token_coverage": summary[
                "complete_token_coverage"
            ],
        })

        current += timedelta(days=1)

    return result


# ============================================================
# SECTION 27 - Full Report Normalization
# ============================================================

def normalize_github_copilot_surfaces(
    records: Iterable[dict[str, Any]],
    *,
    enterprise: str,
    report_start: date,
    report_end: date,
) -> dict[str, Any]:

    _validate_period(
        report_start,
        report_end,
    )

    enterprise = _text(
        enterprise,
        required=True,
    )

    seen_records = set()

    observed_dates = set()

    developers = set()

    daily_records = []

    surface_entries = []

    dimension_counts = defaultdict(int)

    dimension_presence = defaultdict(int)

    for raw_record in records:

        normalized = normalize_surface_record(
            raw_record,
            report_start=report_start,
            report_end=report_end,
        )

        key = (
            normalized["github_user_id"],
            normalized["usage_date"],
        )

        if key in seen_records:
            raise GitHubCopilotSurfaceError(
                "Duplicate developer daily record."
            )

        seen_records.add(key)

        developers.add(
            normalized["github_user_id"]
        )

        observed_dates.add(
            normalized["usage_date"]
        )

        entries = normalized.pop("entries")

        for dimension in normalized[
            "present_dimensions"
        ]:
            dimension_presence[dimension] += 1

        for entry in entries:

            dimension_counts[
                entry["dimension_type"]
            ] += 1

            surface_entries.append(entry)

        daily_records.append(normalized)

    daily_records.sort(
        key=lambda item: (
            item["usage_date"],
            item["github_user_id"],
        )
    )

    surface_entries.sort(
        key=lambda item: (
            item["usage_date"],

            item["github_user_id"],

            item["dimension_type"],

            tuple(
                str(value)
                for value in item[
                    "dimensions"
                ].values()
            ),
        )
    )

    expected_dates = {
        report_start + timedelta(days=offset)
        for offset in range(REPORTING_DAYS)
    }

    missing_dates = sorted(
        expected_dates - observed_dates
    )

    nested_model_count = dimension_counts.get(
        "client_model",
        0,
    )

    return {
        "enterprise": enterprise,

        "platform": "GitHub Copilot",

        "period_code": REPORT_PERIOD,

        "report_start": report_start,

        "report_end": report_end,

        "data_available": bool(daily_records),

        "daily_records": daily_records,

        "surface_entries": surface_entries,

        "surface_adoption": aggregate_surface_flags(
            daily_records
        ),

        "summary": {
            "developer_count": len(developers),

            "daily_record_count": len(
                daily_records
            ),

            "surface_entry_count": len(
                surface_entries
            ),

            "base_surface_entry_count": (
                len(surface_entries)
                - nested_model_count
            ),

            "client_model_entry_count": (
                nested_model_count
            ),

            "reporting_days": REPORTING_DAYS,

            "observed_days": len(
                observed_dates
            ),

            "missing_record_days": len(
                missing_dates
            ),

            "dates_without_records": missing_dates,

            "dimension_counts": dict(
                sorted(dimension_counts.items())
            ),

            "dimension_presence": dict(
                sorted(dimension_presence.items())
            ),
        },
    }


# ============================================================
# SECTION 28 - Dashboard Surface Summaries
# ============================================================

def build_surface_summaries(
    report: dict[str, Any],
) -> dict[str, Any]:

    entries = report["surface_entries"]

    return {
        # ----------------------------------------------------
        # Existing IDE, Feature and Language Analytics
        # ----------------------------------------------------

        "ides": aggregate_surface_dimension(
            entries,
            "ide",
        ),

        "features": aggregate_surface_dimension(
            entries,
            "feature",
        ),

        "languages": aggregate_surface_dimension(
            entries,
            "language_feature",
            group_by=("language",),
        ),

        "models": aggregate_surface_dimension(
            entries,
            "model_feature",
            group_by=("model",),
        ),

        "language_features": (
            aggregate_surface_dimension(
                entries,
                "language_feature",
            )
        ),

        "language_models": (
            aggregate_surface_dimension(
                entries,
                "language_model",
            )
        ),

        "model_features": (
            aggregate_surface_dimension(
                entries,
                "model_feature",
            )
        ),

        # ----------------------------------------------------
        # Advanced Capabilities
        # ----------------------------------------------------

        "plugins": aggregate_surface_dimension(
            entries,
            "plugin",
        ),

        "skills": aggregate_surface_dimension(
            entries,
            "skill",
        ),

        "mcp": aggregate_surface_dimension(
            entries,
            "mcp",
        ),

        "slash_commands": (
            aggregate_surface_dimension(
                entries,
                "slash_cmd",
            )
        ),

        "cli": aggregate_surface_dimension(
            entries,
            "cli",
        ),

        # ----------------------------------------------------
        # Client Analytics
        # ----------------------------------------------------

        "clients": aggregate_surface_dimension(
            entries,
            "client",
        ),

        # ----------------------------------------------------
        # Model Token Analytics
        # ----------------------------------------------------

        "model_token_usage": (
            aggregate_surface_dimension(
                entries,
                "client_model",
                group_by=("model",),
            )
        ),

        "client_model_usage": (
            aggregate_surface_dimension(
                entries,
                "client_model",
                group_by=(
                    "client",
                    "model",
                ),
            )
        ),

        "model_selection_usage": (
            aggregate_surface_dimension(
                entries,
                "client_model",
                group_by=(
                    "model_selection_mode",
                ),
            )
        ),

        "client_model_details": (
            aggregate_surface_dimension(
                entries,
                "client_model",
            )
        ),

        # ----------------------------------------------------
        # Independent Token Totals
        # ----------------------------------------------------

        "token_summary": build_token_summary(
            entries,
            dimension_type="client",
        ),

        "model_token_summary": build_token_summary(
            entries,
            dimension_type="client_model",
        ),

        # ----------------------------------------------------
        # Daily Token Trend
        # ----------------------------------------------------

        "daily_token_usage": (
            build_daily_token_usage(
                entries,
                report_start=report["report_start"],
                report_end=report["report_end"],
            )
        ),

        # ----------------------------------------------------
        # Developer Adoption
        # ----------------------------------------------------

        "surface_adoption": report[
            "surface_adoption"
        ],
    }


# ============================================================
# SECTION 29 - Live GitHub Retrieval
# ============================================================

def get_github_copilot_surfaces(
    *,
    client: GitHubCopilotClient | None = None,
) -> dict[str, Any]:

    if settings.GITHUB_COPILOT_ENABLED is not True:
        raise GitHubCopilotSurfaceError(
            "GitHub Copilot integration is disabled."
        )

    if settings.GITHUB_SYNC_LIVE_ENABLED is not True:
        raise GitHubCopilotSurfaceError(
            "Live GitHub retrieval is disabled."
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if not enterprise:
        raise GitHubCopilotSurfaceError(
            "GitHub enterprise is not configured."
        )

    try:

        github = (
            client
            if client is not None
            else GitHubCopilotClient()
        )

        metadata = github._get(
            USERS_REPORT_ENDPOINT
        )

        if not isinstance(metadata, dict):
            raise GitHubCopilotSurfaceError(
                "Invalid GitHub report metadata."
            )

        report_start = _report_date(
            metadata.get("report_start_day")
        )

        report_end = _report_date(
            metadata.get("report_end_day")
        )

        _validate_period(
            report_start,
            report_end,
        )

        download_links = metadata.get(
            "download_links"
        )

        if (
            not isinstance(download_links, list)
            or not download_links
            or len(download_links) > MAX_REPORT_FILES
        ):
            raise GitHubCopilotSurfaceError(
                "GitHub surface report files unavailable."
            )

        if not all(
            isinstance(link, str)
            and bool(link.strip())
            for link in download_links
        ):
            raise GitHubCopilotSurfaceError(
                "Invalid GitHub report reference."
            )

        if len(set(download_links)) != len(
            download_links
        ):
            raise GitHubCopilotSurfaceError(
                "Duplicate GitHub report files."
            )

        def iter_records():

            for link in download_links:

                rows = github._report(link)

                if isinstance(rows, dict):
                    yield rows
                    continue

                if (
                    not isinstance(rows, Iterable)
                    or isinstance(
                        rows,
                        (str, bytes, bytearray),
                    )
                ):
                    raise GitHubCopilotSurfaceError(
                        "Unexpected GitHub report content."
                    )

                for row in rows:

                    if not isinstance(row, dict):
                        raise GitHubCopilotSurfaceError(
                            "Invalid developer usage row."
                        )

                    yield row

        return normalize_github_copilot_surfaces(
            iter_records(),
            enterprise=enterprise,
            report_start=report_start,
            report_end=report_end,
        )

    except GitHubCopilotSurfaceError:
        raise

    except Exception:
        raise GitHubCopilotSurfaceError(
            "GitHub Copilot surface retrieval failed."
        ) from None


# ============================================================
# SECTION 30 - Implementation Notes
# ============================================================
#
# - Existing GitHub authentication is reused.
#
# - Developer identities are represented by numeric IDs.
#
# - No developer usernames or emails are required.
#
# - Prompt and output tokens remain separate.
#
# - Total tokens are derived from prompt and output tokens
#   when both values are available.
#
# - Average tokens per request are recomputed from paired
#   token and request totals.
#
# - Client totals and model totals are independent.
#
# - CLI metrics are never added to client totals.
#
# - Model selection mode and enterprise custom model status
#   remain available for detailed analysis.
#
# - Missing metrics remain None.
#
# - Reported zero values remain zero.
#
# - Blank model-feature names retain their activity data.
#
# - No monetary cost is inferred from token consumption.
#
# - No database modifications are performed.
#
# ============================================================