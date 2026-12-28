from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Index,
    Integer,
    String,
    UniqueConstraint,
    Uuid,
    func,
)

from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


# ============================================================
# SECTION 01 - Report Export History
# ============================================================


class ReportExport(Base):

    """
    Persistent metadata for generated analytics reports.

    Generated documents are managed separately through
    private export storage.

    Authorization and ownership verification must be
    performed before returning export information or files.
    """

    __tablename__ = "report_exports"

    __table_args__ = (

        # ----------------------------------------------------
        # Unique public export identifier
        # ----------------------------------------------------

        UniqueConstraint(
            "export_id",
            name="uq_report_exports_export_id",
        ),

        # ----------------------------------------------------
        # Export ownership
        # ----------------------------------------------------

        CheckConstraint(
            "length(trim(owner_scope)) > 0",
            name="ck_report_exports_owner_scope",
        ),

        # ----------------------------------------------------
        # Supported report templates
        # ----------------------------------------------------

        CheckConstraint(
            "template IN ("
            "'executive_summary', "
            "'copilot_adoption', "
            "'teams_premium', "
            "'users_departments', "
            "'seat_optimization', "
            "'complete_report'"
            ")",
            name="ck_report_exports_template",
        ),

        # ----------------------------------------------------
        # Supported products
        # ----------------------------------------------------

        CheckConstraint(
            "product IN ("
            "'all', "
            "'paid_copilot', "
            "'teams_premium'"
            ")",
            name="ck_report_exports_product",
        ),

        # ----------------------------------------------------
        # Supported reporting periods
        # ----------------------------------------------------

        CheckConstraint(
            "period_code IN ("
            "'D7', "
            "'D30', "
            "'D90'"
            ")",
            name="ck_report_exports_period",
        ),

        # ----------------------------------------------------
        # Supported export formats
        # ----------------------------------------------------

        CheckConstraint(
            "export_format IN ("
            "'pdf', "
            "'xlsx', "
            "'csv'"
            ")",
            name="ck_report_exports_format",
        ),

        # ----------------------------------------------------
        # Supported execution statuses
        # ----------------------------------------------------

        CheckConstraint(
            "status IN ("
            "'processing', "
            "'completed', "
            "'failed', "
            "'expired'"
            ")",
            name="ck_report_exports_status",
        ),

        # ----------------------------------------------------
        # Report template and product compatibility
        # ----------------------------------------------------

        CheckConstraint(
            "("
            "template IN ("
            "'executive_summary', "
            "'complete_report'"
            ") AND product = 'all'"
            ") OR ("
            "template = 'copilot_adoption' "
            "AND product = 'paid_copilot'"
            ") OR ("
            "template = 'teams_premium' "
            "AND product = 'teams_premium'"
            ") OR ("
            "template IN ("
            "'users_departments', "
            "'seat_optimization'"
            ")"
            ")",
            name="ck_report_exports_template_product",
        ),

        # ----------------------------------------------------
        # Report template and reporting period compatibility
        # ----------------------------------------------------

        CheckConstraint(
            "period_code = 'D90' OR "
            "template IN ("
            "'teams_premium', "
            "'seat_optimization'"
            ")",
            name="ck_report_exports_template_period",
        ),

        # ----------------------------------------------------
        # CSV configuration validation
        # ----------------------------------------------------

        CheckConstraint(
            "export_format <> 'csv' OR ("
            "template IN ("
            "'copilot_adoption', "
            "'teams_premium', "
            "'users_departments', "
            "'seat_optimization'"
            ") "
            "AND NOT include_charts "
            "AND NOT include_recommendations "
            "AND NOT include_methodology"
            ")",
            name="ck_report_exports_csv_options",
        ),

        # ----------------------------------------------------
        # Completion timestamp validation
        # ----------------------------------------------------

        CheckConstraint(
            "completed_at IS NULL OR "
            "completed_at >= created_at",
            name="ck_report_exports_completion_time",
        ),

        # ----------------------------------------------------
        # Expiration timestamp validation
        # ----------------------------------------------------

        CheckConstraint(
            "expires_at IS NULL OR ("
            "completed_at IS NOT NULL "
            "AND expires_at > completed_at"
            ")",
            name="ck_report_exports_expiration_time",
        ),

        # ----------------------------------------------------
        # File size validation
        # ----------------------------------------------------

        CheckConstraint(
            "file_size_bytes IS NULL OR ("
            "file_size_bytes >= 1 "
            "AND file_size_bytes <= 9007199254740991"
            ")",
            name="ck_report_exports_file_size",
        ),

        # ----------------------------------------------------
        # Controlled export error codes
        # ----------------------------------------------------

        CheckConstraint(
            "error_code IS NULL OR "
            "error_code IN ("
            "'data_unavailable', "
            "'data_validation_error', "
            "'generation_error', "
            "'storage_error', "
            "'export_timeout', "
            "'unexpected_error'"
            ")",
            name="ck_report_exports_error_code",
        ),

        # ----------------------------------------------------
        # Export lifecycle integrity
        # ----------------------------------------------------

        CheckConstraint(
            "("
            "status = 'processing' "
            "AND completed_at IS NULL "
            "AND expires_at IS NULL "
            "AND file_size_bytes IS NULL "
            "AND error_code IS NULL"
            ") OR ("
            "status = 'completed' "
            "AND completed_at IS NOT NULL "
            "AND file_size_bytes IS NOT NULL "
            "AND error_code IS NULL"
            ") OR ("
            "status = 'failed' "
            "AND completed_at IS NOT NULL "
            "AND expires_at IS NULL "
            "AND file_size_bytes IS NULL "
            "AND error_code IS NOT NULL"
            ") OR ("
            "status = 'expired' "
            "AND completed_at IS NOT NULL "
            "AND expires_at IS NOT NULL "
            "AND error_code IS NULL"
            ")",
            name="ck_report_exports_lifecycle",
        ),

        # ----------------------------------------------------
        # Export history query indexes
        # ----------------------------------------------------

        Index(
            "ix_report_exports_owner_created",
            "owner_scope",
            "created_at",
            "id",
        ),

        Index(
            "ix_report_exports_owner_status_created",
            "owner_scope",
            "status",
            "created_at",
        ),

        Index(
            "ix_report_exports_status_expiration",
            "status",
            "expires_at",
        ),
    )

    # ========================================================
    # SECTION 02 - Database Identifiers
    # ========================================================

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    export_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        nullable=False,
        default=uuid4,
    )

    # ========================================================
    # SECTION 03 - Export Ownership
    # ========================================================

    owner_scope: Mapped[str] = mapped_column(
        String(160),
        nullable=False,
    )

    # ========================================================
    # SECTION 04 - Report Configuration
    # ========================================================

    template: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
    )

    product: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
    )

    period_code: Mapped[str] = mapped_column(
        String(4),
        nullable=False,
    )

    export_format: Mapped[str] = mapped_column(
        String(8),
        nullable=False,
    )

    # ========================================================
    # SECTION 05 - Report Content Preferences
    # ========================================================

    include_charts: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
    )

    include_recommendations: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
    )

    include_methodology: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
    )

    # ========================================================
    # SECTION 06 - Export Execution Status
    # ========================================================

    status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default="processing",
        server_default="processing",
    )

    # ========================================================
    # SECTION 07 - Execution Timestamps
    # ========================================================

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # History visibility is independent of report retention.

    history_cleared_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # ========================================================
    # SECTION 08 - Generated File Metadata
    # ========================================================

    file_size_bytes: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    # ========================================================
    # SECTION 09 - Controlled Error Information
    # ========================================================

    error_code: Mapped[str | None] = mapped_column(
        String(40),
        nullable=True,
    )


# ============================================================
# SECURITY AND DATA INTEGRITY NOTES
# ============================================================
#
# - Export identifiers are generated by the backend.
# - Export ownership is assigned by the backend.
# - Client-supplied ownership values must never be trusted.
# - Authentication tokens must never be stored.
# - Preview session tokens must never be stored.
# - Raw exception messages must never be persisted.
# - Internal file paths are excluded from public metadata.
# - Generated reports require private storage.
# - File access requires authorization and ownership checks.
# - Expired files must be rejected during retrieval.
# - Export access must respect current privacy approvals.
# - UUID identifiers alone do not authorize downloads.
# - Database constraints enforce valid export lifecycles.
#
# ============================================================