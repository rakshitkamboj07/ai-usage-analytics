"""
AI Usage Pulse - Employee Directory Cache

Provides:
- In-memory employee directory caching
- License inventory caching
- Copilot usage report caching
- Concurrent request protection
- Automatic expiration
- Administrator grant isolation

Each verified administrator grant must receive
its own cache instance.
"""

from threading import Lock, Timer
from time import monotonic


# ============================================================
# SECTION 01 - Cache Configuration
# ============================================================

DIRECTORY_CACHE_SECONDS = 120

LICENSE_CACHE_SECONDS = 300

USAGE_CACHE_SECONDS = 300


# ============================================================
# SECTION 02 - Employee Directory Cache
# ============================================================

class EmployeeDirectoryCache:

    def __init__(
        self,
        deadline: float,
    ):

        self._deadline = deadline

        self._closed = False

        self._lock = Lock()

        self._loads = {
            key: Lock()
            for key in (
                "users",
                "skus",
                "D7",
                "D28",
                "D90",
            )
        }

        self._entries = {}


    # ========================================================
    # SECTION 03 - Administrator Session Validation
    # ========================================================

    def _check(self) -> None:

        if (
            self._closed
            or monotonic() >= self._deadline
        ):

            raise PermissionError(
                "Administrator session expired."
            )


    # ========================================================
    # SECTION 04 - Automatic Cache Expiration
    # ========================================================

    def _expire(
        self,
        key: str,
        expiry: float,
    ) -> None:

        with self._lock:

            entry = self._entries.get(key)

            if entry and entry[0] == expiry:

                del self._entries[key]


    # ========================================================
    # SECTION 05 - Shared Cache Retrieval
    # ========================================================

    def _get(
        self,
        key: str,
        ttl: float,
        load,
    ) -> tuple:

        # Prevent duplicate simultaneous Graph requests
        # for the same resource.

        with self._loads[key]:

            with self._lock:

                self._check()

                entry = self._entries.get(key)

                if (
                    entry
                    and monotonic() < entry[0]
                ):

                    return entry[1]

            # Retrieve fresh data without blocking
            # unrelated cache resources.

            rows = tuple(load())

            with self._lock:

                # Revalidate after the network request.

                self._check()

                expiry = min(
                    self._deadline,
                    monotonic() + ttl,
                )

                timer = Timer(
                    max(
                        0,
                        expiry - monotonic(),
                    ),
                    self._expire,
                    (key, expiry),
                )

                timer.daemon = True

                # Cancel any previous expiration timer.

                if key in self._entries:

                    self._entries[key][2].cancel()

                self._entries[key] = (
                    expiry,
                    rows,
                    timer,
                )

                timer.start()

                return rows


    # ========================================================
    # SECTION 06 - Microsoft Graph Employee Directory
    # ========================================================

    def users(
        self,
        client,
    ) -> tuple:

        return self._get(
            "users",
            DIRECTORY_CACHE_SECONDS,

            lambda: client._get_collection(
                "/users",
                params={
                    "$select": (
                        "id,displayName,"
                        "userPrincipalName,"
                        "department,"
                        "assignedLicenses,"
                        "accountEnabled,"
                        "userType"
                    ),
                    "$top": "999",
                },
            ),
        )


    # ========================================================
    # SECTION 07 - Microsoft Graph License Inventory
    # ========================================================

    def skus(
        self,
        client,
    ) -> tuple:

        return self._get(
            "skus",
            LICENSE_CACHE_SECONDS,
            client.get_subscribed_skus,
        )


    # ========================================================
    # SECTION 08 - Copilot Usage Reports
    # ========================================================

    def report(
        self,
        client,
        period: str,
    ) -> tuple:

        if period not in (
            "D7",
            "D28",
            "D90",
        ):

            raise ValueError(
                "Unsupported reporting period."
            )

        return self._get(
            period,
            USAGE_CACHE_SECONDS,

            lambda: client.get_copilot_usage_report(
                period
            ),
        )


    # ========================================================
    # SECTION 09 - Administrator Logout and Invalidation
    # ========================================================

    def close(self) -> None:

        with self._lock:

            self._closed = True

            for _, _, timer in self._entries.values():

                timer.cancel()

            self._entries.clear()