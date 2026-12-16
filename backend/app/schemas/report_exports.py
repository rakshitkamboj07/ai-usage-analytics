from datetime import date
from enum import StrEnum
from typing import Self
from uuid import UUID

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# ============================================================
# SECTION 01 - Supported Report Templates
# ============================================================


class ReportTemplate(StrEnum):

    EXECUTIVE_SUMMARY = "executive_summary"

    COPILOT_ADOPTION = "copilot_adoption"

    TEAMS_PREMIUM = "teams_premium"

    USERS_DEPARTMENTS = "users_departments"

    SEAT_OPTIMIZATION = "seat_optimization"

    COMPLETE_REPORT = "complete_report"


# ============================================================
# SECTION 02 - Supported Products
# ============================================================


class ReportProduct(StrEnum):

    ALL = "all"

    PAID_COPILOT = "paid_copilot"

    TEAMS_PREMIUM = "teams_premium"


# ============================================================
# SECTION 03 - Supported Export Formats
# ============================================================


class ReportFormat(StrEnum):

    PDF = "pdf"

    EXCEL = "xlsx"

    CSV = "csv"


# ============================================================
# SECTION 04 - Supported Reporting Periods
# ============================================================


class ReportPeriod(StrEnum):

    D7 = "D7"

    D30 = "D30"

    D90 = "D90"


# ============================================================
# SECTION 05 - Report Execution Status
# ============================================================


class ReportExportStatus(StrEnum):

    PROCESSING = "processing"

    COMPLETED = "completed"

    FAILED = "failed"

    EXPIRED = "expired"


# ============================================================
# SECTION 06 - Safe Export Error Codes
# ============================================================


class ReportExportErrorCode(StrEnum):

    DATA_UNAVAILABLE = "data_unavailable"

    DATA_VALIDATION_ERROR = "data_validation_error"

    GENERATION_ERROR = "generation_error"

    STORAGE_ERROR = "storage_error"

    EXPORT_TIMEOUT = "export_timeout"

    UNEXPECTED_ERROR = "unexpected_error"


# ============================================================
# SECTION 07 - Report Configuration Rules
# ============================================================


_TEMPLATE_PRODUCTS: dict[
    ReportTemplate,
    frozenset[ReportProduct],
] = {

    ReportTemplate.EXECUTIVE_SUMMARY: frozenset({
        ReportProduct.ALL,
    }),

    ReportTemplate.COPILOT_ADOPTION: frozenset({
        ReportProduct.PAID_COPILOT,
    }),

    ReportTemplate.TEAMS_PREMIUM: frozenset({
        ReportProduct.TEAMS_PREMIUM,
    }),

    ReportTemplate.USERS_DEPARTMENTS: frozenset({
        ReportProduct.ALL,
        ReportProduct.PAID_COPILOT,
        ReportProduct.TEAMS_PREMIUM,
    }),

    ReportTemplate.SEAT_OPTIMIZATION: frozenset({
        ReportProduct.ALL,
        ReportProduct.PAID_COPILOT,
        ReportProduct.TEAMS_PREMIUM,
    }),

    ReportTemplate.COMPLETE_REPORT: frozenset({
        ReportProduct.ALL,
    }),
}


# Existing Copilot aggregate analytics use D90.
#
# Historical license inventory can support shorter
# reporting windows through the existing services.

_TEMPLATE_PERIODS: dict[
    ReportTemplate,
    frozenset[ReportPeriod],
] = {

    ReportTemplate.EXECUTIVE_SUMMARY: frozenset({
        ReportPeriod.D90,
    }),

    ReportTemplate.COPILOT_ADOPTION: frozenset({
        ReportPeriod.D90,
    }),

    ReportTemplate.TEAMS_PREMIUM: frozenset({
        ReportPeriod.D7,
        ReportPeriod.D30,
        ReportPeriod.D90,
    }),

    ReportTemplate.USERS_DEPARTMENTS: frozenset({
        ReportPeriod.D90,
    }),

    ReportTemplate.SEAT_OPTIMIZATION: frozenset({
        ReportPeriod.D7,
        ReportPeriod.D30,
        ReportPeriod.D90,
    }),

    ReportTemplate.COMPLETE_REPORT: frozenset({
        ReportPeriod.D90,
    }),
}


_CSV_TEMPLATES = frozenset({

    ReportTemplate.COPILOT_ADOPTION,

    ReportTemplate.TEAMS_PREMIUM,

    ReportTemplate.USERS_DEPARTMENTS,

    ReportTemplate.SEAT_OPTIMIZATION,
})


# ============================================================
# SECTION 08 - Shared Schema Configuration
# ============================================================


class ReportSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        allow_inf_nan=False,
    )


# ============================================================
# SECTION 09 - Report Export Request
# ============================================================


class ReportExportRequest(ReportSchema):

    """
    Validated configuration for report previews
    and downloadable report generation.

    Authentication, authorization and privacy
    approval are enforced by the backend.
    """

    template: ReportTemplate

    product: ReportProduct

    period_code: ReportPeriod = ReportPeriod.D90

    format: ReportFormat = ReportFormat.PDF

    include_charts: bool = Field(
        default=True,
        strict=True,
    )

    include_recommendations: bool = Field(
        default=True,
        strict=True,
    )

    include_methodology: bool = Field(
        default=True,
        strict=True,
    )

    # --------------------------------------------------------
    # Validate compatible report configurations
    # --------------------------------------------------------

    @model_validator(mode="after")
    def validate_configuration(self) -> Self:

        supported_products = _TEMPLATE_PRODUCTS[
            self.template
        ]

        if self.product not in supported_products:

            raise ValueError(
                "The selected product is not supported "
                "by this report template."
            )

        supported_periods = _TEMPLATE_PERIODS[
            self.template
        ]

        if self.period_code not in supported_periods:

            raise ValueError(
                "The selected reporting period is not "
                "supported by this report template."
            )

        if self.format == ReportFormat.CSV:

            if self.template not in _CSV_TEMPLATES:

                raise ValueError(
                    "CSV export requires a supported "
                    "tabular report template."
                )

            if (
                self.include_charts
                or self.include_recommendations
                or self.include_methodology
            ):

                raise ValueError(
                    "CSV exports cannot include charts, "
                    "recommendations or methodology."
                )

        return self


# ============================================================
# SECTION 10 - Report Dataset Metadata
# ============================================================


class ReportDatasetMetadata(ReportSchema):

    """
    Reporting dates and availability for each
    dataset included in the report.
    """

    dataset_name: str = Field(
        min_length=1,
        max_length=120,
    )

    data_available: bool = Field(
        strict=True,
    )

    latest_data_date: date | None = None

    period_start: date | None = None

    period_end: date | None = None

    observed_days: int | None = Field(
        default=None,
        ge=0,
        le=90,
        strict=True,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
        max_length=50,
    )

    @model_validator(mode="after")
    def validate_reporting_dates(self) -> Self:

        if (
            self.period_start is None
        ) != (
            self.period_end is None
        ):

            raise ValueError(
                "Reporting period boundaries "
                "must be provided together."
            )

        if (
            self.period_start is not None
            and self.period_end is not None
        ):

            if self.period_start > self.period_end:

                raise ValueError(
                    "Reporting period start cannot "
                    "exceed the reporting period end."
                )

            reporting_days = (
                self.period_end
                - self.period_start
            ).days + 1

            if (
                self.observed_days is not None
                and self.observed_days > reporting_days
            ):

                raise ValueError(
                    "Observed days exceed the "
                    "reporting period."
                )

        return self


# ============================================================
# SECTION 11 - Report Preview Section
# ============================================================


class ReportPreviewSection(ReportSchema):

    section_id: str = Field(
        min_length=1,
        max_length=80,
        pattern=r"^[a-z][a-z0-9_]*$",
    )

    title: str = Field(
        min_length=1,
        max_length=150,
    )

    description: str = Field(
        min_length=1,
        max_length=1000,
    )

    data_available: bool = Field(
        strict=True,
    )


# ============================================================
# SECTION 12 - Report Preview Response
# ============================================================


class ReportPreviewResponse(ReportSchema):

    """
    Metadata and section availability for
    the selected report.

    Detailed preview content will be supplied
    through approved analytics response models.
    """

    generated_at: AwareDatetime

    configuration: ReportExportRequest

    report_title: str = Field(
        min_length=1,
        max_length=150,
    )

    data_available: bool = Field(
        strict=True,
    )

    datasets: list[ReportDatasetMetadata] = Field(
        default_factory=list,
        max_length=50,
    )

    sections: list[ReportPreviewSection] = Field(
        default_factory=list,
        max_length=50,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
        max_length=100,
    )

    @model_validator(mode="after")
    def validate_preview(self) -> Self:

        section_ids = [
            section.section_id
            for section in self.sections
        ]

        if len(section_ids) != len(set(section_ids)):

            raise ValueError(
                "Duplicate report sections "
                "are not permitted."
            )

        if self.data_available:

            if not any(
                section.data_available
                for section in self.sections
            ):

                raise ValueError(
                    "An available report requires "
                    "at least one available section."
                )

            if not any(
                dataset.data_available
                for dataset in self.datasets
            ):

                raise ValueError(
                    "An available report requires "
                    "at least one available dataset."
                )

        elif any(
            section.data_available
            for section in self.sections
        ):

            raise ValueError(
                "Unavailable reports cannot contain "
                "available report sections."
            )

        return self


# ============================================================
# SECTION 13 - Report Export History Record
# ============================================================


class ReportExportRecord(ReportSchema):

    """
    Public export execution metadata.

    Internal storage locations and authentication
    information must never be exposed.
    """

    export_id: UUID

    report_title: str = Field(
        min_length=1,
        max_length=150,
    )

    configuration: ReportExportRequest

    status: ReportExportStatus

    created_at: AwareDatetime

    completed_at: AwareDatetime | None = None

    expires_at: AwareDatetime | None = None

    file_size_bytes: int | None = Field(
        default=None,
        ge=1,
        le=9_007_199_254_740_991,
        strict=True,
    )

    download_available: bool = Field(
        default=False,
        strict=True,
    )

    error_code: ReportExportErrorCode | None = None

    # --------------------------------------------------------
    # Export lifecycle validation
    # --------------------------------------------------------

    @model_validator(mode="after")
    def validate_export_record(self) -> Self:

        if (
            self.completed_at is not None
            and self.completed_at < self.created_at
        ):

            raise ValueError(
                "Export completion cannot occur "
                "before creation."
            )

        if self.expires_at is not None:

            if self.completed_at is None:

                raise ValueError(
                    "Export expiration requires "
                    "a completion timestamp."
                )

            if self.expires_at <= self.completed_at:

                raise ValueError(
                    "Export expiration must occur "
                    "after completion."
                )

        if self.status == ReportExportStatus.PROCESSING:

            if any(
                value is not None
                for value in (
                    self.completed_at,
                    self.expires_at,
                    self.file_size_bytes,
                    self.error_code,
                )
            ):

                raise ValueError(
                    "Processing exports cannot contain "
                    "completion metadata."
                )

        else:

            if self.completed_at is None:

                raise ValueError(
                    "Finished exports require "
                    "a completion timestamp."
                )

        if self.status == ReportExportStatus.FAILED:

            if self.error_code is None:

                raise ValueError(
                    "Failed exports require "
                    "a safe error code."
                )

            if (
                self.file_size_bytes is not None
                or self.expires_at is not None
            ):

                raise ValueError(
                    "Failed exports cannot contain "
                    "downloadable file metadata."
                )

        elif self.error_code is not None:

            raise ValueError(
                "Only failed exports may contain "
                "an error code."
            )

        if self.status == ReportExportStatus.COMPLETED:

            if self.file_size_bytes is None:

                raise ValueError(
                    "Completed exports require "
                    "a valid file size."
                )

        if self.status == ReportExportStatus.EXPIRED:

            if self.expires_at is None:

                raise ValueError(
                    "Expired exports require "
                    "an expiration timestamp."
                )

        if (
            self.download_available
            and self.status != ReportExportStatus.COMPLETED
        ):

            raise ValueError(
                "Only completed exports can "
                "be downloaded."
            )

        return self


# ============================================================
# SECTION 14 - Paginated Export History
# ============================================================


class ReportExportHistory(ReportSchema):

    generated_at: AwareDatetime

    page: int = Field(
        ge=1,
        strict=True,
    )

    page_size: int = Field(
        ge=1,
        le=50,
        strict=True,
    )

    total_records: int = Field(
        ge=0,
        strict=True,
    )

    records: list[ReportExportRecord] = Field(
        default_factory=list,
        max_length=50,
    )

    @model_validator(mode="after")
    def validate_history(self) -> Self:

        if len(self.records) > self.page_size:

            raise ValueError(
                "Export history exceeds "
                "the requested page size."
            )

        offset = (
            self.page - 1
        ) * self.page_size

        available_records = max(
            self.total_records - offset,
            0,
        )

        if len(self.records) > available_records:

            raise ValueError(
                "Export history exceeds "
                "the available record count."
            )

        export_ids = [
            record.export_id
            for record in self.records
        ]

        if len(export_ids) != len(set(export_ids)):

            raise ValueError(
                "Duplicate export records "
                "are not permitted."
            )

        for record in self.records:

            if (
                record.download_available
                and record.expires_at is not None
                and record.expires_at <= self.generated_at
            ):

                raise ValueError(
                    "Expired files cannot be "
                    "marked as downloadable."
                )

        return self


# ============================================================
# SECURITY AND DATA INTEGRITY NOTES
# ============================================================
#
# - Only supported report templates are accepted.
# - Only supported product combinations are accepted.
# - Reporting periods follow existing analytics capabilities.
# - CSV exports contain tabular information only.
# - No arbitrary file paths are accepted from clients.
# - No arbitrary database queries are accepted.
# - No employee identifiers are requested by this schema.
# - Internal storage paths must remain private.
# - Authentication and authorization are enforced separately.
# - Export ownership must be verified on every retrieval.
# - Existing privacy suppression policies remain applicable.
# - Download authorization must be checked at request time.
# - Missing analytics must never be replaced with zero.
# - Historical observations must never be fabricated.
#
# ============================================================