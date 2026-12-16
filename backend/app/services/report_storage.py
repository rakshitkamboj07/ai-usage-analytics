"""Private file storage for server-generated reports on a single host."""

import os

from datetime import UTC, datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from uuid import UUID

from cryptography.exceptions import InvalidTag

from cryptography.hazmat.primitives.ciphers.aead import (
    AESGCM,
)


# ============================================================
# SECTION 01 - Storage Exceptions
# ============================================================

class StorageError(Exception):
    pass


class ReportUnavailable(StorageError):
    pass


# ============================================================
# SECTION 02 - Report Storage Service
# ============================================================

class ReportStorage:

    def __init__(
        self,
        root: Path,
        key: bytes,
    ):

        root = Path(root)

        if (
            not root.is_absolute()
            or root == root.parent
        ):

            raise ValueError(
                "Provide a dedicated absolute storage directory."
            )

        if (
            not isinstance(key, bytes)
            or len(key) != 32
        ):

            raise ValueError(
                "Expected a 32-byte storage key."
            )

        root.mkdir(
            mode=0o700,
            parents=True,
            exist_ok=True,
        )

        if (
            root.is_symlink()
            or getattr(
                root,
                "is_junction",
                lambda: False,
            )()
        ):

            raise ValueError(
                "Storage directory cannot be a link."
            )

        self.root = root.resolve(
            strict=True
        )

        self.cipher = AESGCM(key)


    # ========================================================
    # SECTION 03 - Ownership and File Path Validation
    # ========================================================

    def _target(
        self,
        record,
        owner_scope: str,
    ):

        if (
            not isinstance(owner_scope, str)
            or not owner_scope.strip()
            or owner_scope != record.owner_scope
            or not isinstance(record.export_id, UUID)
            or record.export_format not in (
                "pdf",
                "xlsx",
                "csv",
            )
        ):

            raise ReportUnavailable()

        path = self.root / (
            record.export_id.hex + ".enc"
        )

        aad = (
            f"report-v1:{record.export_id.hex}:"
            f"{record.export_format}:{owner_scope}"
        ).encode("utf-8")

        return path, aad


    # ========================================================
    # SECTION 04 - Encrypted Report Storage
    # ========================================================

    def save(
        self,
        record,
        *,
        owner_scope: str,
        content: bytes,
    ) -> int:

        path, aad = self._target(
            record,
            owner_scope,
        )

        if record.status != "processing":

            raise StorageError(
                "Expected a processing export."
            )

        if (
            not isinstance(content, bytes)
            or not content
        ):

            raise StorageError(
                "Expected non-empty report bytes."
            )

        nonce = os.urandom(12)

        encrypted = self.cipher.encrypt(
            nonce,
            content,
            aad,
        )

        try:

            temp = NamedTemporaryFile(
                dir=self.root,
                delete=False,
            )

            stage = Path(temp.name)

            try:

                with temp:

                    temp.write(nonce)

                    temp.write(encrypted)

                    temp.flush()

                    os.fsync(
                        temp.fileno()
                    )

                os.link(
                    stage,
                    path,
                )

            finally:

                stage.unlink(
                    missing_ok=True
                )

        except OSError as exc:

            raise StorageError(
                "Could not store export."
            ) from exc

        return len(content)


    # ========================================================
    # SECTION 05 - Authorized Report Retrieval
    # ========================================================

    def read(
        self,
        record,
        *,
        owner_scope: str,
    ) -> bytes:

        path, aad = self._target(
            record,
            owner_scope,
        )

        expiry = record.expires_at

        if (
            record.status != "completed"
            or not isinstance(expiry, datetime)
            or expiry.utcoffset() is None
            or expiry <= datetime.now(UTC)
            or type(record.file_size_bytes) is not int
            or record.file_size_bytes <= 0
        ):

            raise ReportUnavailable()

        try:

            if (
                path.is_symlink()
                or not path.is_file()
            ):

                raise ReportUnavailable()

            if (
                path.stat().st_size
                != record.file_size_bytes + 28
            ):

                raise ReportUnavailable()

            data = path.read_bytes()

            plain = self.cipher.decrypt(
                data[:12],
                data[12:],
                aad,
            )

        except (
            OSError,
            InvalidTag,
            ValueError,
        ) as exc:

            raise ReportUnavailable() from exc

        if (
            len(plain) != record.file_size_bytes
            or expiry <= datetime.now(UTC)
        ):

            raise ReportUnavailable()

        return plain


    # ========================================================
    # SECTION 06 - Expired Report Cleanup
    # ========================================================

    def delete_expired(
        self,
        record,
    ) -> bool:

        if (
            record.status != "expired"
            or not isinstance(
                record.expires_at,
                datetime,
            )
            or record.expires_at.utcoffset() is None
            or record.expires_at > datetime.now(UTC)
        ):

            raise StorageError(
                "Expected an expired export."
            )

        path, _ = self._target(
            record,
            record.owner_scope,
        )

        try:

            path.unlink()

            return True

        except FileNotFoundError:

            return False

        except OSError as exc:

            raise StorageError(
                "Could not remove expired export."
            ) from exc


# ============================================================
# SECURITY AND STORAGE NOTES
# ============================================================
#
# - Storage keys must be managed outside source control.
# - Export identifiers must come from trusted database records.
# - Owner scope must come from authenticated backend identity.
# - Generated reports are encrypted before disk persistence.
# - Existing exports cannot be silently overwritten.
# - Expired reports cannot be downloaded.
# - Cleanup requires an expired database record.
# - The storage directory must be private to the application.
# - Backend authorization remains authoritative.
#
# ============================================================