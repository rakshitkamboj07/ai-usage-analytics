
from __future__ import annotations

import hashlib
import json

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import (
    GitHubCopilotSnapshot,
    GitHubCopilotUserSnapshot,
    GitHubCopilotUserDailyUsage,
    GitHubCopilotSurfaceUsage,
    GitHubCopilotClientUsage,
    GitHubCopilotModelUsage,
)


# ============================================================
# SECTION 01 - Constants
# ============================================================

MAX_BIGINT = 9223372036854775807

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

SURFACE_TYPES = frozenset({
    "ide",
    "feature",
    "language_feature",
    "language_model",
    "model_feature",
    "plugin",
    "skill",
    "mcp",
    "slash_cmd",
    "cli",
})

SUPPORTED_TYPES = SURFACE_TYPES | {
    "client",
    "client_model",
}


# ============================================================
# SECTION 02 - Persistence Error
# ============================================================

class GitHubCopilotSurfacePersistenceError(RuntimeError):
    """Surface analytics persistence failed."""


# ============================================================
# SECTION 03 - Validation Helpers
# ============================================================

def _integer(
    value: Any,
    *,
    required: bool = False,
) -> int | None:

    if value is None:

        if required:
            raise GitHubCopilotSurfacePersistenceError(
                "Required integer is missing."
            )

        return None

    if (
        type(value) is not int
        or value < 0
        or value > MAX_BIGINT
    ):
        raise GitHubCopilotSurfacePersistenceError(
            "Invalid integer metric."
        )

    return value


def _text(
    value: Any,
    *,
    required: bool = True,
    max_length: int = 255,
) -> str | None:

    if value is None and not required:
        return None

    if (
        not isinstance(value, str)
        or not value.strip()
        or len(value.strip()) > max_length
    ):
        raise GitHubCopilotSurfacePersistenceError(
            "Invalid text dimension."
        )

    return value.strip()


def _date(value: Any) -> date:

    if type(value) is date:
        return value

    if isinstance(value, str):

        try:
            return date.fromisoformat(value)

        except ValueError:
            pass

    raise GitHubCopilotSurfacePersistenceError(
        "Invalid reporting date."
    )


def _boolean(value: Any) -> bool | None:

    if value is None:
        return None

    if type(value) is not bool:
        raise GitHubCopilotSurfacePersistenceError(
            "Invalid boolean dimension."
        )

    return value


def _mapping(value: Any) -> dict:

    if not isinstance(value, dict):
        raise GitHubCopilotSurfacePersistenceError(
            "Invalid analytics mapping."
        )

    return value


# ============================================================
# SECTION 04 - Deterministic Identity
# ============================================================

def _identity_key(dimensions: dict) -> str:

    try:

        canonical = json.dumps(
            dimensions,
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
            allow_nan=False,
        )

    except (TypeError, ValueError):

        raise GitHubCopilotSurfacePersistenceError(
            "Invalid identity dimensions."
        ) from None

    return hashlib.sha256(
        canonical.encode("utf-8")
    ).hexdigest()


# ============================================================
# SECTION 05 - Token Metrics
# ============================================================

def _token_values(metrics: dict) -> dict:

    values = {
        field: _integer(metrics.get(field))
        for field in TOKEN_FIELDS
    }

    prompt = values["prompt_tokens_sum"]

    output = values["output_tokens_sum"]

    requests = values["request_count"]

    total = (
        prompt + output
        if prompt is not None and output is not None
        else None
    )

    if "total_tokens" in metrics:

        reported_total = metrics["total_tokens"]

        if reported_total is not None:

            if (
                type(reported_total) is not int
                or reported_total < 0
            ):
                raise GitHubCopilotSurfacePersistenceError(
                    "Invalid total token count."
                )

        if reported_total != total:
            raise GitHubCopilotSurfacePersistenceError(
                "Token reconciliation failed."
            )

    average = None

    if (
        total is not None
        and requests is not None
        and requests > 0
    ):

        average = (
            Decimal(total) / Decimal(requests)
        ).quantize(
            Decimal("0.000001"),
            rounding=ROUND_HALF_UP,
        )

    values["avg_tokens_per_request"] = average

    return values


# ============================================================
# SECTION 06 - Snapshot Resolution
# ============================================================

def _resolve_snapshot(
    db: Session,
    report: dict,
) -> GitHubCopilotSnapshot:

    enterprise = _text(report.get("enterprise"))

    start = _date(report.get("report_start"))

    end = _date(report.get("report_end"))

    if (end - start).days != 27:
        raise GitHubCopilotSurfacePersistenceError(
            "Expected a 28-day reporting period."
        )

    statement = (
        select(GitHubCopilotSnapshot)
        .where(
            GitHubCopilotSnapshot.enterprise == enterprise,
            GitHubCopilotSnapshot.report_start == start,
            GitHubCopilotSnapshot.report_end == end,
        )
        .with_for_update()
    )

    snapshot = db.execute(
        statement
    ).scalar_one_or_none()

    if snapshot is None:
        raise GitHubCopilotSurfacePersistenceError(
            "Matching GitHub Copilot snapshot not found. "
            "Synchronize developer usage first."
        )

    return snapshot


# ============================================================
# SECTION 07 - Developer Daily Usage Mapping
# ============================================================

def _daily_usage_map(
    db: Session,
    snapshot_id: int,
) -> dict:

    statement = (
        select(
            GitHubCopilotUserSnapshot.github_user_id,
            GitHubCopilotUserDailyUsage.usage_date,
            GitHubCopilotUserDailyUsage.id,
        )
        .join(
            GitHubCopilotUserDailyUsage,
            GitHubCopilotUserDailyUsage.user_snapshot_id
            == GitHubCopilotUserSnapshot.id,
        )
        .where(
            GitHubCopilotUserSnapshot.snapshot_id
            == snapshot_id
        )
    )

    result = {}

    for user_id, usage_date, daily_id in db.execute(
        statement
    ):

        key = (user_id, usage_date)

        if key in result:
            raise GitHubCopilotSurfacePersistenceError(
                "Duplicate developer daily identity."
            )

        result[key] = daily_id

    return result


# ============================================================
# SECTION 08 - Prepare Surface Records
# ============================================================

def _prepare_records(
    report: dict,
    daily_map: dict,
) -> tuple[list, list, list, set]:

    surfaces = []

    clients = []

    models = []

    daily_ids = set()

    daily_keys = set()

    seen = set()

    client_keys = set()

    start = _date(report["report_start"])

    end = _date(report["report_end"])

    daily_records = report.get("daily_records")

    entries = report.get("surface_entries")

    if (
        not isinstance(daily_records, list)
        or not isinstance(entries, list)
    ):
        raise GitHubCopilotSurfacePersistenceError(
            "Invalid normalized report structure."
        )

    if not daily_records:
        raise GitHubCopilotSurfacePersistenceError(
            "Empty report cannot replace stored analytics."
        )

    for record in daily_records:

        record = _mapping(record)

        user_id = _integer(
            record.get("github_user_id"),
            required=True,
        )

        usage_date = _date(
            record.get("usage_date")
        )

        if not start <= usage_date <= end:
            raise GitHubCopilotSurfacePersistenceError(
                "Developer record outside reporting period."
            )

        key = (user_id, usage_date)

        if key in daily_keys:
            raise GitHubCopilotSurfacePersistenceError(
                "Duplicate normalized daily record."
            )

        daily_keys.add(key)

        if key not in daily_map:
            raise GitHubCopilotSurfacePersistenceError(
                "Developer daily usage record is missing."
            )

        daily_ids.add(daily_map[key])

    for entry in entries:

        entry = _mapping(entry)

        user_id = _integer(
            entry.get("github_user_id"),
            required=True,
        )

        usage_date = _date(
            entry.get("usage_date")
        )

        key = (user_id, usage_date)

        if key not in daily_keys:
            raise GitHubCopilotSurfacePersistenceError(
                "Surface entry has no matching daily record."
            )

        daily_id = daily_map[key]

        dimension_type = _text(
            entry.get("dimension_type"),
            max_length=64,
        )

        if dimension_type not in SUPPORTED_TYPES:
            raise GitHubCopilotSurfacePersistenceError(
                "Unsupported surface dimension."
            )

        dimensions = _mapping(
            entry.get("dimensions")
        )

        metrics = _mapping(
            entry.get("metrics")
        )

        if not dimensions:
            raise GitHubCopilotSurfacePersistenceError(
                "Surface dimensions cannot be empty."
            )

        # ----------------------------------------------------
        # Client Token Analytics
        # ----------------------------------------------------

        if dimension_type == "client":

            client = _text(
                dimensions.get("client")
            )

            identity = (
                daily_id,
                "client",
                client,
            )

            values = {
                "user_daily_usage_id": daily_id,
                "client": client,
                "session_count": _integer(
                    metrics.get("session_count")
                ),
                **_token_values(metrics),
            }

            clients.append(values)

            client_keys.add(
                (daily_id, client)
            )

        # ----------------------------------------------------
        # Nested Model Token Analytics
        # ----------------------------------------------------

        elif dimension_type == "client_model":

            client = _text(
                dimensions.get("client")
            )

            model = _text(
                dimensions.get("model")
            )

            selection_mode = _text(
                dimensions.get("model_selection_mode"),
                required=False,
            )

            custom_model = _boolean(
                dimensions.get(
                    "is_custom_enterprise_model"
                )
            )

            model_key = _identity_key({
                "model": model,
                "model_selection_mode": selection_mode,
                "is_custom_enterprise_model": custom_model,
            })

            identity = (
                daily_id,
                "client_model",
                client,
                model_key,
            )

            models.append({
                "parent_key": (daily_id, client),
                "model": model,
                "model_key": model_key,
                "model_selection_mode": selection_mode,
                "is_custom_enterprise_model": custom_model,
                **_token_values(metrics),
            })

        # ----------------------------------------------------
        # Surface Productivity Analytics
        # ----------------------------------------------------

        else:

            dimension_key = _identity_key(
                dimensions
            )

            identity = (
                daily_id,
                dimension_type,
                dimension_key,
            )

            activity = {
                field: _integer(metrics.get(field))
                for field in ACTIVITY_FIELDS
            }

            additional = {
                field: value
                for field, value in metrics.items()
                if field not in ACTIVITY_FIELDS
            }

            try:

                json.dumps(
                    additional,
                    allow_nan=False,
                )

            except (TypeError, ValueError):

                raise GitHubCopilotSurfacePersistenceError(
                    "Invalid additional metrics."
                ) from None

            surfaces.append({
                "user_daily_usage_id": daily_id,
                "dimension_type": dimension_type,
                "dimension_key": dimension_key,
                "dimensions": dimensions,
                "additional_metrics": additional or None,
                **activity,
            })

        if identity in seen:
            raise GitHubCopilotSurfacePersistenceError(
                "Duplicate normalized surface identity."
            )

        seen.add(identity)

    for model in models:

        if model["parent_key"] not in client_keys:
            raise GitHubCopilotSurfacePersistenceError(
                "Model token record has no parent client."
            )

    return surfaces, clients, models, daily_ids


# ============================================================
# SECTION 09 - Token Reconciliation
# ============================================================

def _token_totals(records: list[dict]) -> dict:

    result = {}

    for field in TOKEN_FIELDS:

        values = [
            row[field]
            for row in records
            if row.get(field) is not None
        ]

        result[field] = (
            sum(values) if values else None
        )

    complete_totals = [
        row["prompt_tokens_sum"]
        + row["output_tokens_sum"]

        for row in records

        if row.get("prompt_tokens_sum") is not None
        and row.get("output_tokens_sum") is not None
    ]

    result["total_tokens"] = (
        sum(complete_totals)
        if complete_totals
        else None
    )

    return result


# ============================================================
# SECTION 10 - Database Replacement
# ============================================================

def _replace_records(
    db: Session,
    *,
    surfaces: list,
    clients: list,
    models: list,
    daily_ids: set,
) -> dict:

    ids = sorted(daily_ids)

    # Delete only the daily records included in this report.
    # Model rows are removed through database cascade.

    db.execute(
        delete(GitHubCopilotClientUsage)
        .where(
            GitHubCopilotClientUsage.user_daily_usage_id
            .in_(ids)
        )
        .execution_options(
            synchronize_session=False
        )
    )

    db.execute(
        delete(GitHubCopilotSurfaceUsage)
        .where(
            GitHubCopilotSurfaceUsage.user_daily_usage_id
            .in_(ids)
        )
        .execution_options(
            synchronize_session=False
        )
    )

    db.flush()

    # Insert surface productivity records.

    surface_objects = [
        GitHubCopilotSurfaceUsage(**row)
        for row in surfaces
    ]

    db.add_all(surface_objects)

    # Insert client token records.

    client_objects = [
        GitHubCopilotClientUsage(**row)
        for row in clients
    ]

    db.add_all(client_objects)

    db.flush()

    parent_map = {
        (
            row.user_daily_usage_id,
            row.client,
        ): row.id

        for row in client_objects
    }

    # Insert model token records.

    model_objects = []

    for row in models:

        values = dict(row)

        parent_key = values.pop("parent_key")

        model_objects.append(
            GitHubCopilotModelUsage(
                client_usage_id=parent_map[parent_key],
                **values,
            )
        )

    db.add_all(model_objects)

    db.flush()

    # Read persisted data back from PostgreSQL.

    stored_surfaces = db.scalars(
        select(GitHubCopilotSurfaceUsage)
        .where(
            GitHubCopilotSurfaceUsage.user_daily_usage_id
            .in_(ids)
        )
    ).all()

    stored_clients = db.scalars(
        select(GitHubCopilotClientUsage)
        .where(
            GitHubCopilotClientUsage.user_daily_usage_id
            .in_(ids)
        )
    ).all()

    stored_models = db.scalars(
        select(GitHubCopilotModelUsage)
        .join(
            GitHubCopilotClientUsage,
            GitHubCopilotModelUsage.client_usage_id
            == GitHubCopilotClientUsage.id,
        )
        .where(
            GitHubCopilotClientUsage.user_daily_usage_id
            .in_(ids)
        )
    ).all()

    if (
        len(stored_surfaces) != len(surfaces)
        or len(stored_clients) != len(clients)
        or len(stored_models) != len(models)
    ):
        raise GitHubCopilotSurfacePersistenceError(
            "Persisted record count reconciliation failed."
        )

    def extract_tokens(rows):

        return [
            {
                field: getattr(row, field)
                for field in TOKEN_FIELDS
            }

            for row in rows
        ]

    expected_client_tokens = _token_totals(clients)

    expected_model_tokens = _token_totals(models)

    stored_client_tokens = _token_totals(
        extract_tokens(stored_clients)
    )

    stored_model_tokens = _token_totals(
        extract_tokens(stored_models)
    )

    if expected_client_tokens != stored_client_tokens:
        raise GitHubCopilotSurfacePersistenceError(
            "Client token reconciliation failed."
        )

    if expected_model_tokens != stored_model_tokens:
        raise GitHubCopilotSurfacePersistenceError(
            "Model token reconciliation failed."
        )

    return {
        "surface_records": len(stored_surfaces),
        "client_records": len(stored_clients),
        "model_records": len(stored_models),
        "client_token_totals": stored_client_tokens,
        "model_token_totals": stored_model_tokens,
        "token_reconciliation_passed": True,
    }


# ============================================================
# SECTION 11 - Public Persistence Service
# ============================================================

def persist_github_copilot_surfaces(
    db: Session,
    report: dict[str, Any],
) -> dict[str, Any]:
    """
    Persist normalized surface and token analytics.

    Transaction ownership remains with the caller.
    This service never commits the outer transaction.
    """

    report = _mapping(report)

    try:

        with db.begin_nested():

            snapshot = _resolve_snapshot(
                db,
                report,
            )

            daily_map = _daily_usage_map(
                db,
                snapshot.id,
            )

            surfaces, clients, models, daily_ids = (
                _prepare_records(
                    report,
                    daily_map,
                )
            )

            result = _replace_records(
                db,
                surfaces=surfaces,
                clients=clients,
                models=models,
                daily_ids=daily_ids,
            )

            return {
                "status": "success",
                "snapshot_id": snapshot.id,
                "enterprise": report["enterprise"],
                "report_start": _date(
                    report["report_start"]
                ),
                "report_end": _date(
                    report["report_end"]
                ),
                "developer_daily_records": len(
                    daily_ids
                ),
                **result,
            }

    except GitHubCopilotSurfacePersistenceError:
        raise

    except Exception:
        raise GitHubCopilotSurfacePersistenceError(
            "GitHub Copilot surface persistence failed."
        ) from None
