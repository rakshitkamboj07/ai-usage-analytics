from __future__ import annotations

import hashlib
import hmac
import math
import re
import secrets
import time

from collections import OrderedDict
from concurrent.futures import Future
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal
from threading import Lock, Timer
from typing import Callable, Literal

from app.core.config import settings

from app.schemas.copilot_studio_dashboard import (
    CopilotStudioDashboardResponse,
)

from app.services.copilot_studio_dashboard import (
    CopilotStudioDashboardAccessError,
    get_copilot_studio_dashboard,
)


# ============================================================
# SECTION 01 - Cache Configuration
# ============================================================

CACHE_TTL_SECONDS = 300

CACHE_MAX_ENTRIES = 8

CACHE_MAX_BYTES = 32 * 1024 * 1024

CACHE_MAX_INFLIGHT_REQUESTS = 4

CACHE_WAIT_TIMEOUT_SECONDS = 175

CACHE_POLICY_VERSION = 2

DEFAULT_COST_PER_TOKEN_USD = Decimal("0.01")

ALLOWED_ENVIRONMENTS = frozenset(
    {
        "ALL",
        "K-HUB-ENV",
        "PREPROD-COPILOT",
    }
)

ALLOWED_MODES = frozenset(
    {
        "business",
        "test",
        "all",
    }
)

CacheStatus = Literal[
    "hit",
    "miss",
    "coalesced",
]

# Process-local secret.
# Never persisted or exposed to the frontend.

_SCOPE_SECRET = secrets.token_bytes(32)


# ============================================================
# SECTION 02 - Cache Exceptions
# ============================================================

class CopilotStudioCacheError(RuntimeError):

    """Base exception for dashboard cache operations."""


class CopilotStudioCacheBusyError(
    CopilotStudioCacheError
):

    """Maximum concurrent dashboard loads reached."""


class CopilotStudioCacheInvalidatedError(
    CopilotStudioCacheError
):

    """The corresponding cache scope was invalidated."""


# ============================================================
# SECTION 03 - Administrator Cache Scope
# ============================================================

def derive_copilot_studio_cache_scope(
    verified_identity: str,
) -> str:

    """
    Derive an opaque cache scope from an identity that has
    already been authenticated and authorized by the backend.

    The input must never come directly from a frontend query
    parameter or an unverified identity header.
    """

    if not isinstance(verified_identity, str):

        raise ValueError(
            "A verified administrator identity is required."
        )

    if not verified_identity.strip():

        raise ValueError(
            "Administrator identity cannot be empty."
        )

    if len(verified_identity) > 4096:

        raise ValueError(
            "Administrator identity exceeds maximum length."
        )

    return hmac.new(
        _SCOPE_SECRET,
        verified_identity.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def _validate_cache_scope(
    cache_scope: str,
) -> None:

    if (
        not isinstance(cache_scope, str)
        or re.fullmatch(
            r"[0-9a-f]{64}",
            cache_scope,
        ) is None
    ):

        raise ValueError(
            "Invalid administrator cache scope."
        )


# ============================================================
# SECTION 04 - Cache Data Structures
# ============================================================

@dataclass(frozen=True, slots=True)
class CopilotStudioDashboardCacheKey:

    cache_scope: str = field(repr=False)

    environment: str

    mode: str

    days: int

    reporting_day: date

    usd_to_inr_rate: Decimal

    exchange_rate_date: date

    cost_per_token_usd: Decimal

    minimum_group_size: int

    policy_version: int = CACHE_POLICY_VERSION


@dataclass(frozen=True, slots=True)
class CachePayload:

    body: bytes

    cacheable: bool = True


@dataclass(frozen=True, slots=True)
class CachedPayloadResult:

    payload: CachePayload

    status: CacheStatus


@dataclass(slots=True)
class _CacheEntry:

    payload: CachePayload

    expires_at: float

    size_bytes: int

    marker: object

    timer: Timer


@dataclass(slots=True)
class _InflightRequest:

    future: Future[CachePayload]

    invalidated: bool = False


@dataclass(frozen=True, slots=True)
class CopilotStudioDashboardCacheResult:

    data: CopilotStudioDashboardResponse

    status: CacheStatus


# ============================================================
# SECTION 05 - Dashboard Cache Implementation
# ============================================================

class CopilotStudioDashboardCache:

    """
    Thread-safe, bounded, in-memory dashboard cache.

    Supports:

    - Time-based expiration
    - Least-recently-used eviction
    - Concurrent request deduplication
    - Administrator scope isolation
    - Explicit refresh
    - Cache invalidation
    - Automatic expired payload removal
    """

    def __init__(
        self,
        *,
        ttl_seconds: float = CACHE_TTL_SECONDS,
        max_entries: int = CACHE_MAX_ENTRIES,
        max_bytes: int = CACHE_MAX_BYTES,
        max_inflight: int = CACHE_MAX_INFLIGHT_REQUESTS,
        wait_timeout: float = CACHE_WAIT_TIMEOUT_SECONDS,
    ) -> None:

        if (
            not math.isfinite(ttl_seconds)
            or ttl_seconds <= 0
        ):

            raise ValueError(
                "Cache TTL must be positive and finite."
            )

        if (
            not math.isfinite(wait_timeout)
            or wait_timeout <= 0
        ):

            raise ValueError(
                "Cache wait timeout must be positive."
            )

        if (
            max_entries < 1
            or max_bytes < 1
            or max_inflight < 1
        ):

            raise ValueError(
                "Invalid cache capacity configuration."
            )

        self._ttl_seconds = ttl_seconds

        self._max_entries = max_entries

        self._max_bytes = max_bytes

        self._max_inflight = max_inflight

        self._wait_timeout = wait_timeout

        self._lock = Lock()

        self._entries: OrderedDict[
            CopilotStudioDashboardCacheKey,
            _CacheEntry,
        ] = OrderedDict()

        self._inflight: dict[
            CopilotStudioDashboardCacheKey,
            _InflightRequest,
        ] = {}

        self._total_bytes = 0

        self._counters = {
            "hits": 0,
            "misses": 0,
            "coalesced": 0,
            "refreshes": 0,
            "evictions": 0,
            "expirations": 0,
            "failures": 0,
            "oversized_responses": 0,
            "hits_during_refresh": 0,
            "load_duration_ms_total": 0.0,
            "load_duration_ms_last": 0.0,
            "load_duration_ms_max": 0.0,
            "successful_loads": 0,
        }

    # ========================================================
    # SECTION 06 - Entry Removal
    # ========================================================

    def _remove_entry_locked(
        self,
        key: CopilotStudioDashboardCacheKey,
    ) -> bool:

        entry = self._entries.pop(
            key,
            None,
        )

        if entry is None:

            return False

        entry.timer.cancel()

        self._total_bytes -= entry.size_bytes

        return True

    # ========================================================
    # SECTION 07 - Automatic Expiration
    # ========================================================

    def _expire_entry(
        self,
        key: CopilotStudioDashboardCacheKey,
        marker: object,
    ) -> None:

        with self._lock:

            entry = self._entries.get(key)

            if entry is None:

                return

            # Prevent an old expiration timer from
            # deleting a newly refreshed response.

            if entry.marker is not marker:

                return

            if self._remove_entry_locked(key):

                self._counters["expirations"] += 1

    def _prune_expired_locked(
        self,
    ) -> None:

        now = time.monotonic()

        expired_keys = [
            key
            for key, entry in self._entries.items()
            if entry.expires_at <= now
        ]

        for key in expired_keys:

            if self._remove_entry_locked(key):

                self._counters["expirations"] += 1

    # ========================================================
    # SECTION 08 - Capacity Management
    # ========================================================

    def _evict_oldest_locked(
        self,
    ) -> None:

        if not self._entries:

            return

        oldest_key = next(
            iter(self._entries)
        )

        if self._remove_entry_locked(oldest_key):

            self._counters["evictions"] += 1

    def _store_entry_locked(
        self,
        key: CopilotStudioDashboardCacheKey,
        payload: CachePayload,
    ) -> None:

        if not payload.cacheable:

            return

        size_bytes = len(payload.body)

        if size_bytes > self._max_bytes:

            self._counters[
                "oversized_responses"
            ] += 1

            return

        self._prune_expired_locked()

        self._remove_entry_locked(key)

        while self._entries and (
            len(self._entries) >= self._max_entries
            or (
                self._total_bytes + size_bytes
                > self._max_bytes
            )
        ):

            self._evict_oldest_locked()

        marker = object()

        timer = Timer(
            self._ttl_seconds,
            self._expire_entry,
            args=(key, marker),
        )

        timer.daemon = True

        entry = _CacheEntry(
            payload=payload,
            expires_at=(
                time.monotonic()
                + self._ttl_seconds
            ),
            size_bytes=size_bytes,
            marker=marker,
            timer=timer,
        )

        self._entries[key] = entry

        self._entries.move_to_end(key)

        self._total_bytes += size_bytes

        try:

            timer.start()

        except BaseException:

            self._remove_entry_locked(key)

            raise

    # ========================================================
    # SECTION 09 - Cache Retrieval and Single Flight
    # ========================================================

    def get_or_load(
        self,
        key: CopilotStudioDashboardCacheKey,
        loader: Callable[[], CachePayload],
        *,
        force_refresh: bool = False,
    ) -> CachedPayloadResult:

        _validate_cache_scope(key.cache_scope)

        with self._lock:

            self._prune_expired_locked()

            inflight = self._inflight.get(key)

            if inflight is not None and inflight.invalidated:

                raise CopilotStudioCacheInvalidatedError(
                    "Cache scope has been invalidated."
                )

            cached = self._entries.get(key)

            # Return valid cached data even when another
            # request is refreshing the same dataset.

            if cached is not None and not force_refresh:

                self._entries.move_to_end(key)

                self._counters["hits"] += 1

                if inflight is not None:

                    self._counters["hits_during_refresh"] = (
                        self._counters.get(
                            "hits_during_refresh", 0
                        ) + 1
                    )

                return CachedPayloadResult(
                    payload=cached.payload,
                    status="hit",
                )

            if inflight is not None:

                self._counters["coalesced"] += 1

                is_loader = False

            else:

                if len(self._inflight) >= self._max_inflight:

                    raise CopilotStudioCacheBusyError(
                        "Dashboard analytics are busy."
                    )

                if force_refresh:

                    # Preserve the previous valid response
                    # until replacement analytics are ready.

                    self._counters["refreshes"] += 1

                self._counters["misses"] += 1

                inflight = _InflightRequest(
                    future=Future(),
                )

                self._inflight[key] = inflight

                is_loader = True

        # Wait only when there is no usable cached response,
        # or the caller explicitly requested fresh data.

        if not is_loader:

            payload = inflight.future.result(
                timeout=self._wait_timeout,
            )

            return CachedPayloadResult(
                payload=payload,
                status="coalesced",
            )

        load_started = time.perf_counter()

        try:

            payload = loader()

            if (
                not isinstance(payload, CachePayload)
                or not isinstance(payload.body, bytes)
            ):

                raise TypeError(
                    "Invalid dashboard cache payload."
                )

            with self._lock:

                if inflight.invalidated:

                    raise CopilotStudioCacheInvalidatedError(
                        "Dashboard cache scope expired."
                    )

                elapsed_ms = (
                    time.perf_counter() - load_started
                ) * 1000

                if (
                    payload.cacheable
                    and len(payload.body) <= self._max_bytes
                ):

                    self._store_entry_locked(
                        key,
                        payload,
                    )

                else:

                    # Do not retain superseded analytics
                    # after an unavailable or oversized result.

                    self._remove_entry_locked(key)

                    if (
                        payload.cacheable
                        and len(payload.body) > self._max_bytes
                    ):

                        self._counters[
                            "oversized_responses"
                        ] += 1

                self._counters["successful_loads"] = (
                    self._counters.get(
                        "successful_loads", 0
                    ) + 1
                )

                self._counters["load_duration_ms_total"] = (
                    self._counters.get(
                        "load_duration_ms_total", 0.0
                    ) + elapsed_ms
                )

                self._counters["load_duration_ms_last"] = (
                    elapsed_ms
                )

                self._counters["load_duration_ms_max"] = max(
                    self._counters.get(
                        "load_duration_ms_max", 0.0
                    ),
                    elapsed_ms,
                )

                inflight.future.set_result(payload)

                self._inflight.pop(key, None)

            return CachedPayloadResult(
                payload=payload,
                status="miss",
            )

        except BaseException as exc:

            with self._lock:

                self._counters["failures"] += 1

                self._inflight.pop(key, None)

                if not inflight.future.done():

                    inflight.future.set_exception(exc)

            raise

    # ========================================================
    # SECTION 10 - Administrator Scope Invalidation
    # ========================================================

    def invalidate_scope(
        self,
        cache_scope: str,
    ) -> int:

        _validate_cache_scope(cache_scope)

        removed_count = 0

        with self._lock:

            matching_keys = [
                key
                for key in self._entries
                if key.cache_scope == cache_scope
            ]

            for key in matching_keys:

                if self._remove_entry_locked(key):

                    removed_count += 1

            for key, request in self._inflight.items():

                if key.cache_scope == cache_scope:

                    request.invalidated = True

        return removed_count

    # ========================================================
    # SECTION 11 - Complete Cache Clearing
    # ========================================================

    def clear(self) -> None:

        with self._lock:

            for key in list(self._entries):

                self._remove_entry_locked(key)

            for request in self._inflight.values():

                request.invalidated = True

    # ========================================================
    # SECTION 12 - Safe Cache Diagnostics
    # ========================================================

    def statistics(
        self,
    ) -> dict[str, int | float]:

        with self._lock:

            self._prune_expired_locked()

            return {
                **self._counters,

                "entries": len(self._entries),

                "inflight_requests": len(
                    self._inflight
                ),

                "payload_bytes": self._total_bytes,

                "max_entries": self._max_entries,

                "max_bytes": self._max_bytes,

                "ttl_seconds": self._ttl_seconds,

                "average_load_duration_ms": (
                    self._counters["load_duration_ms_total"]
                    / self._counters["successful_loads"]
                    if self._counters["successful_loads"]
                    else 0.0
                ),
            }


# ============================================================
# SECTION 13 - Process-Level Cache Instance
# ============================================================

copilot_studio_dashboard_cache = (
    CopilotStudioDashboardCache()
)


# ============================================================
# SECTION 14 - Privacy Release Protection
# ============================================================

def _require_live_release() -> None:

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise CopilotStudioDashboardAccessError(
            "Copilot Studio analytics release is unavailable."
        )


# ============================================================
# SECTION 15 - Request Validation
# ============================================================

def _validate_dashboard_request(
    *,
    cache_scope: str,
    days: int,
    environment: str,
    mode: str,
    usd_to_inr_rate: Decimal,
    exchange_rate_date: date,
    cost_per_token_usd: Decimal,
) -> None:

    _validate_cache_scope(cache_scope)

    if (
        type(days) is not int
        or not 1 <= days <= 90
    ):

        raise ValueError(
            "Reporting period must be between 1 and 90 days."
        )

    if environment not in ALLOWED_ENVIRONMENTS:

        raise ValueError(
            "Unsupported Copilot Studio environment."
        )

    if mode not in ALLOWED_MODES:

        raise ValueError(
            "Unsupported conversation mode."
        )

    if (
        not usd_to_inr_rate.is_finite()
        or usd_to_inr_rate <= 0
    ):

        raise ValueError(
            "Invalid USD to INR conversion rate."
        )

    if (
        not cost_per_token_usd.is_finite()
        or cost_per_token_usd <= 0
    ):

        raise ValueError(
            "Invalid modeled token cost."
        )

    if type(exchange_rate_date) is not date:

        raise ValueError(
            "Invalid exchange rate date."
        )


# ============================================================
# SECTION 16 - Cached Dashboard Service
# ============================================================

def get_cached_copilot_studio_dashboard(
    *,
    admin_department_reporting: bool = False,
    cache_scope: str,
    usd_to_inr_rate: Decimal | str | int,
    exchange_rate_date: date,
    cost_per_token_usd: Decimal | str | int = (
        DEFAULT_COST_PER_TOKEN_USD
    ),
    environment: str | None = None,
    days: int = 28,
    mode: str = "business",
    force_refresh: bool = False,
) -> CopilotStudioDashboardCacheResult:

    """
    Retrieve Copilot Studio dashboard analytics.

    This function must only be called after the existing
    administrator authorization dependency succeeds.
    """

    # Check the privacy policy even when the requested
    # response is already present in the cache.

    _require_live_release()

    normalized_environment = (
        "ALL"
        if environment is None
        else environment
    )

    normalized_exchange_rate = Decimal(
        str(usd_to_inr_rate)
    )

    normalized_token_cost = Decimal(
        str(cost_per_token_usd)
    )

    _validate_dashboard_request(
        cache_scope=cache_scope,
        days=days,
        environment=normalized_environment,
        mode=mode,
        usd_to_inr_rate=normalized_exchange_rate,
        exchange_rate_date=exchange_rate_date,
        cost_per_token_usd=normalized_token_cost,
    )

    key = CopilotStudioDashboardCacheKey(
        cache_scope=cache_scope,

        environment=normalized_environment,

        mode=mode,

        days=days,

        reporting_day=datetime.now(
            timezone.utc
        ).date(),

        usd_to_inr_rate=normalized_exchange_rate,

        exchange_rate_date=exchange_rate_date,

        cost_per_token_usd=normalized_token_cost,

        minimum_group_size=(
            (1 if admin_department_reporting is True else settings.PRIVACY_MIN_GROUP_SIZE)
        ),
    )

    # ========================================================
    # Retrieve and Validate Fresh Analytics
    # ========================================================

    def load_dashboard() -> CachePayload:

        _require_live_release()

        result = get_copilot_studio_dashboard(
            usd_to_inr_rate=normalized_exchange_rate,

            exchange_rate_date=exchange_rate_date,

            cost_per_token_usd=normalized_token_cost,

            environment=normalized_environment,

            days=days,

            mode=mode,
                     admin_department_reporting=admin_department_reporting,
                 )

        validated = (
            CopilotStudioDashboardResponse.model_validate(
                result
            )
        )

        _require_live_release()

        return CachePayload(
            body=validated.model_dump_json().encode(
                "utf-8"
            ),

            cacheable=(
                validated.data_available is True
            ),
        )

    cached_result = (
        copilot_studio_dashboard_cache.get_or_load(
            key,
            load_dashboard,
            force_refresh=force_refresh,
        )
    )

    _require_live_release()

    # Deserialize into a new model so callers cannot
    # mutate shared cached analytics.

    dashboard = (
        CopilotStudioDashboardResponse.model_validate_json(
            cached_result.payload.body
        )
    )

    return CopilotStudioDashboardCacheResult(
        data=dashboard,

        status=cached_result.status,
    )


# ============================================================
# SECTION 17 - Public Cache Management Functions
# ============================================================

def invalidate_copilot_studio_dashboard_scope(
    cache_scope: str,
) -> int:

    return (
        copilot_studio_dashboard_cache.invalidate_scope(
            cache_scope
        )
    )


def clear_copilot_studio_dashboard_cache() -> None:

    copilot_studio_dashboard_cache.clear()


def get_copilot_studio_dashboard_cache_statistics(
) -> dict[str, int | float]:

    return (
        copilot_studio_dashboard_cache.statistics()
    )