
from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings

from app.models import (
    GitHubCopilotSnapshot,
    GitHubCopilotUserSnapshot,
    GitHubCopilotUserDailyUsage,
    GitHubCopilotSurfaceUsage,
    GitHubCopilotClientUsage,
    GitHubCopilotModelUsage,
)

from app.services.github_copilot_surfaces import (
    aggregate_surface_dimension,
    build_token_summary,
    build_daily_token_usage,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

PLATFORM = "GitHub Copilot"

PERIOD_CODE = "D28"

REPORTING_DAYS = 28

ACTIVITY_FIELDS = (
    "user_initiated_interaction_count",
    "code_generation_activity_count",
    "code_acceptance_activity_count",
    "loc_added_sum",
    "loc_deleted_sum",
    "loc_suggested_to_add_sum",
    "loc_suggested_to_delete_sum",
    "interaction_count",
)

TOKEN_FIELDS = (
    "request_count",
    "prompt_tokens_sum",
    "output_tokens_sum",
)

SOURCE_LIMITATIONS = [
    "Analytics are based on synchronized GitHub reports.",
    "Missing metrics are not treated as zero.",
    "Client and model token totals are independent.",
    "Model coverage may differ from client coverage.",
    "Token consumption does not represent monetary cost.",
    "Average tokens per request uses paired observations.",
    "Missing reporting days do not imply zero activity.",
]


# ============================================================
# SECTION 02 - Dashboard Errors
# ============================================================

class GitHubCopilotSurfacesDashboardError(RuntimeError):
    """GitHub surface dashboard retrieval failed."""


# ============================================================
# SECTION 03 - Configuration Validation
# ============================================================

def _get_enterprise() -> str:

    if settings.GITHUB_COPILOT_ENABLED is not True:

        raise GitHubCopilotSurfacesDashboardError(
            "GitHub Copilot integration is disabled."
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if not enterprise:

        raise GitHubCopilotSurfacesDashboardError(
            "GitHub enterprise is not configured."
        )

    return enterprise


# ============================================================
# SECTION 04 - Snapshot Resolution
# ============================================================

def _latest_snapshot(
    db: Session,
    enterprise: str,
) -> GitHubCopilotSnapshot | None:

    statement = (
        select(GitHubCopilotSnapshot)
        .where(
            GitHubCopilotSnapshot.enterprise
            == enterprise
        )
        .order_by(
            GitHubCopilotSnapshot.report_end.desc(),
            GitHubCopilotSnapshot.id.desc(),
        )
        .limit(1)
    )

    return db.execute(
        statement
    ).scalar_one_or_none()


# ============================================================
# SECTION 05 - Empty Dashboard
# ============================================================

def _empty_dashboard(
    enterprise: str,
    snapshot: GitHubCopilotSnapshot | None = None,
) -> dict[str, Any]:

    return {
        "platform": PLATFORM,
        "enterprise": enterprise,
        "period_code": PERIOD_CODE,
        "data_available": False,

        "snapshot_id": (
            snapshot.id
            if snapshot is not None
            else None
        ),

        "report_start": (
            snapshot.report_start.isoformat()
            if snapshot is not None
            else None
        ),

        "report_end": (
            snapshot.report_end.isoformat()
            if snapshot is not None
            else None
        ),

        "kpis": {
            "total_tokens": None,
            "prompt_tokens": None,
            "output_tokens": None,
            "total_requests": None,
            "total_sessions": None,
            "avg_tokens_per_request": None,
            "developers_with_token_records": None,
            "client_count": None,
            "model_count": None,
        },

        "token_summary": build_token_summary(
            [],
            dimension_type="client",
        ),

        "model_token_summary": build_token_summary(
            [],
            dimension_type="client_model",
        ),

        "daily_token_usage": [],
        "token_distribution": [],
        "clients": [],
        "model_token_usage": [],
        "client_model_usage": [],
        "model_selection_usage": [],
        "client_model_details": [],
        "ides": [],
        "features": [],
        "languages": [],
        "models": [],
        "language_features": [],
        "language_models": [],
        "model_features": [],
        "plugins": [],
        "skills": [],
        "mcp": [],
        "slash_commands": [],
        "cli": [],

        "data_quality": {
            "reporting_days": REPORTING_DAYS,
            "observed_days": None,
            "missing_days": None,
            "surface_records": 0,
            "client_records": 0,
            "model_records": 0,
            "complete_token_coverage": False,
            "complete_model_token_coverage": False,
        },

        "source_limitations": SOURCE_LIMITATIONS.copy(),
    }


# ============================================================
# SECTION 06 - Token Metric Reconstruction
# ============================================================

def _token_metrics(
    row,
    *,
    include_sessions: bool = False,
) -> dict[str, Any]:

    metrics = {
        field: getattr(row, field)
        for field in TOKEN_FIELDS
    }

    prompt = metrics["prompt_tokens_sum"]

    output = metrics["output_tokens_sum"]

    metrics["total_tokens"] = (
        prompt + output
        if prompt is not None and output is not None
        else None
    )

    metrics["avg_tokens_per_request"] = (
        float(row.avg_tokens_per_request)
        if row.avg_tokens_per_request is not None
        else None
    )

    if include_sessions:

        metrics["session_count"] = row.session_count

    return metrics


# ============================================================
# SECTION 07 - Surface Database Retrieval
# ============================================================

def _load_surface_entries(
    db: Session,
    snapshot_id: int,
) -> list[dict[str, Any]]:

    surface = GitHubCopilotSurfaceUsage

    daily = GitHubCopilotUserDailyUsage

    developer = GitHubCopilotUserSnapshot

    statement = (
        select(
            surface,
            daily.usage_date,
            developer.github_user_id,
        )
        .select_from(surface)
        .join(
            daily,
            daily.id == surface.user_daily_usage_id,
        )
        .join(
            developer,
            developer.id == daily.user_snapshot_id,
        )
        .where(
            developer.snapshot_id == snapshot_id
        )
    )

    entries = []

    for row, usage_date, github_user_id in db.execute(
        statement
    ):

        metrics = dict(
            row.additional_metrics or {}
        )

        metrics.update({
            field: getattr(row, field)
            for field in ACTIVITY_FIELDS
        })

        entries.append({
            "github_user_id": github_user_id,
            "usage_date": usage_date,
            "dimension_type": row.dimension_type,
            "dimensions": dict(row.dimensions),
            "metrics": metrics,
        })

    return entries


# ============================================================
# SECTION 08 - Client Token Retrieval
# ============================================================

def _load_client_entries(
    db: Session,
    snapshot_id: int,
) -> list[dict[str, Any]]:

    client = GitHubCopilotClientUsage

    daily = GitHubCopilotUserDailyUsage

    developer = GitHubCopilotUserSnapshot

    statement = (
        select(
            client,
            daily.usage_date,
            developer.github_user_id,
        )
        .select_from(client)
        .join(
            daily,
            daily.id == client.user_daily_usage_id,
        )
        .join(
            developer,
            developer.id == daily.user_snapshot_id,
        )
        .where(
            developer.snapshot_id == snapshot_id
        )
    )

    entries = []

    for row, usage_date, github_user_id in db.execute(
        statement
    ):

        entries.append({
            "github_user_id": github_user_id,
            "usage_date": usage_date,
            "dimension_type": "client",

            "dimensions": {
                "client": row.client,
            },

            "metrics": _token_metrics(
                row,
                include_sessions=True,
            ),
        })

    return entries


# ============================================================
# SECTION 09 - Model Token Retrieval
# ============================================================

def _load_model_entries(
    db: Session,
    snapshot_id: int,
) -> list[dict[str, Any]]:

    model = GitHubCopilotModelUsage

    client = GitHubCopilotClientUsage

    daily = GitHubCopilotUserDailyUsage

    developer = GitHubCopilotUserSnapshot

    statement = (
        select(
            model,
            client.client,
            daily.usage_date,
            developer.github_user_id,
        )
        .select_from(model)
        .join(
            client,
            client.id == model.client_usage_id,
        )
        .join(
            daily,
            daily.id == client.user_daily_usage_id,
        )
        .join(
            developer,
            developer.id == daily.user_snapshot_id,
        )
        .where(
            developer.snapshot_id == snapshot_id
        )
    )

    entries = []

    for (
        row,
        client_name,
        usage_date,
        github_user_id,
    ) in db.execute(statement):

        entries.append({
            "github_user_id": github_user_id,
            "usage_date": usage_date,
            "dimension_type": "client_model",

            "dimensions": {
                "client": client_name,
                "model": row.model,
                "model_selection_mode":
                    row.model_selection_mode,
                "is_custom_enterprise_model":
                    row.is_custom_enterprise_model,
            },

            "metrics": _token_metrics(row),
        })

    return entries


# ============================================================
# SECTION 10 - Reporting Period Validation
# ============================================================

def _validate_entries(
    entries: list[dict[str, Any]],
    snapshot: GitHubCopilotSnapshot,
) -> None:

    if (
        snapshot.report_end
        - snapshot.report_start
    ).days != 27:

        raise GitHubCopilotSurfacesDashboardError(
            "Invalid dashboard reporting period."
        )

    for entry in entries:

        if not (
            snapshot.report_start
            <= entry["usage_date"]
            <= snapshot.report_end
        ):

            raise GitHubCopilotSurfacesDashboardError(
                "Stored analytics outside reporting period."
            )


# ============================================================
# SECTION 11 - Dashboard KPI Cards
# ============================================================

def _build_kpis(
    client_summary: dict,
    model_summary: dict,
) -> dict[str, Any]:

    return {
        "total_tokens":
            client_summary["total_tokens"],

        "prompt_tokens":
            client_summary["prompt_tokens_sum"],

        "output_tokens":
            client_summary["output_tokens_sum"],

        "total_requests":
            client_summary["request_count"],

        "total_sessions":
            client_summary["session_count"],

        "avg_tokens_per_request":
            client_summary["avg_tokens_per_request"],

        "developers_with_token_records": (
            client_summary["unique_developers"]
            if client_summary["records"] > 0
            else None
        ),

        "client_count": (
            client_summary["client_count"]
            if client_summary["records"] > 0
            else None
        ),

        "model_count": (
            model_summary["model_count"]
            if model_summary["records"] > 0
            else None
        ),
    }


# ============================================================
# SECTION 12 - Token Distribution
# ============================================================

def _token_distribution(
    summary: dict,
) -> list[dict[str, Any]]:

    if not summary["complete_token_coverage"]:

        return []

    prompt = summary["prompt_tokens_sum"]

    output = summary["output_tokens_sum"]

    if prompt is None or output is None:

        return []

    total = prompt + output

    if total <= 0:

        return []

    return [
        {
            "name": "Prompt Tokens",
            "tokens": prompt,
            "percentage": round(
                prompt / total * 100,
                2,
            ),
        },
        {
            "name": "Output Tokens",
            "tokens": output,
            "percentage": round(
                output / total * 100,
                2,
            ),
        },
    ]


# ============================================================
# SECTION 13 - Daily Token Trend
# ============================================================

def _daily_token_trend(
    entries: list[dict],
    snapshot: GitHubCopilotSnapshot,
) -> list[dict]:

    trend = build_daily_token_usage(
        entries,
        report_start=snapshot.report_start,
        report_end=snapshot.report_end,
    )

    if len(trend) != REPORTING_DAYS:

        raise GitHubCopilotSurfacesDashboardError(
            "Invalid daily token trend length."
        )

    return [
        {
            **item,
            "day": item["day"].isoformat(),
        }
        for item in trend
    ]


# ============================================================
# SECTION 14 - Surface Analytics Aggregation
# ============================================================

def _surface_analytics(
    entries: list[dict],
) -> dict[str, Any]:

    return {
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

        "language_features": aggregate_surface_dimension(
            entries,
            "language_feature",
        ),

        "language_models": aggregate_surface_dimension(
            entries,
            "language_model",
        ),

        "model_features": aggregate_surface_dimension(
            entries,
            "model_feature",
        ),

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

        "slash_commands": aggregate_surface_dimension(
            entries,
            "slash_cmd",
        ),

        "cli": aggregate_surface_dimension(
            entries,
            "cli",
        ),
    }


# ============================================================
# SECTION 15 - Client and Model Analytics
# ============================================================

def _token_analytics(
    entries: list[dict],
) -> dict[str, Any]:

    return {
        "clients": aggregate_surface_dimension(
            entries,
            "client",
        ),

        "model_token_usage": aggregate_surface_dimension(
            entries,
            "client_model",
            group_by=("model",),
        ),

        "client_model_usage": aggregate_surface_dimension(
            entries,
            "client_model",
            group_by=("client", "model"),
        ),

        "model_selection_usage": aggregate_surface_dimension(
            entries,
            "client_model",
            group_by=("model_selection_mode",),
        ),

        "client_model_details": aggregate_surface_dimension(
            entries,
            "client_model",
        ),
    }


# ============================================================
# SECTION 16 - Data Quality
# ============================================================

def _data_quality(
    surface_entries: list,
    client_entries: list,
    model_entries: list,
    client_summary: dict,
    model_summary: dict,
) -> dict[str, Any]:

    entries = (
        surface_entries
        + client_entries
        + model_entries
    )

    observed_dates = {
        entry["usage_date"]
        for entry in entries
    }

    return {
        "reporting_days": REPORTING_DAYS,

        "observed_days": len(observed_dates),

        "missing_days": (
            REPORTING_DAYS - len(observed_dates)
        ),

        "surface_records": len(surface_entries),

        "client_records": len(client_entries),

        "model_records": len(model_entries),

        "complete_token_coverage":
            client_summary["complete_token_coverage"],

        "complete_model_token_coverage":
            model_summary["complete_token_coverage"],

        "complete_average_coverage":
            client_summary["complete_average_coverage"],

        "client_token_reporting_records":
            client_summary["token_reporting_records"],

        "model_token_reporting_records":
            model_summary["token_reporting_records"],
    }


# ============================================================
# SECTION 17 - Main Dashboard Service
# ============================================================

def get_github_copilot_surfaces_dashboard(
    db: Session,
) -> dict[str, Any]:
    """
    Internal database-backed analytics service.

    The API layer must enforce approved admin access
    and applicable privacy release policies before
    exposing this response.

    No live GitHub API requests are performed.
    No developer identifiers are returned.
    """

    enterprise = _get_enterprise()

    snapshot = _latest_snapshot(
        db,
        enterprise,
    )

    if snapshot is None:

        return _empty_dashboard(
            enterprise
        )

    surface_entries = _load_surface_entries(
        db,
        snapshot.id,
    )

    client_entries = _load_client_entries(
        db,
        snapshot.id,
    )

    model_entries = _load_model_entries(
        db,
        snapshot.id,
    )

    entries = (
        surface_entries
        + client_entries
        + model_entries
    )

    if not entries:

        return _empty_dashboard(
            enterprise,
            snapshot,
        )

    _validate_entries(
        entries,
        snapshot,
    )

    client_summary = build_token_summary(
        client_entries,
        dimension_type="client",
    )

    model_summary = build_token_summary(
        model_entries,
        dimension_type="client_model",
    )

    return {
        "platform": PLATFORM,

        "enterprise": enterprise,

        "period_code": PERIOD_CODE,

        "data_available": True,

        "snapshot_id": snapshot.id,

        "report_start":
            snapshot.report_start.isoformat(),

        "report_end":
            snapshot.report_end.isoformat(),

        "kpis": _build_kpis(
            client_summary,
            model_summary,
        ),

        "token_summary": client_summary,

        "model_token_summary": model_summary,

        "token_distribution": _token_distribution(
            client_summary
        ),

        "daily_token_usage": _daily_token_trend(
            client_entries,
            snapshot,
        ),

        **_surface_analytics(entries),

        **_token_analytics(entries),

        "data_quality": _data_quality(
            surface_entries,
            client_entries,
            model_entries,
            client_summary,
            model_summary,
        ),

        "source_limitations":
            SOURCE_LIMITATIONS.copy(),
    }
